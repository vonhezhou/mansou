import { titleMatcher } from "@mansou/contracts";
import { retryAfterDeadline } from "@mansou/core";
import { randomUUID } from "node:crypto";
import { AppError } from "../errors.js";
import { AsyncLocalStorage } from "node:async_hooks";
import type { StorageDatabase } from "@mansou/storage";

export type SourceKind = "comic" | "novel";
export type QualityOperation = "search" | "details" | "catalog" | "content" | "download";
type Category = "timeout" | "network" | "limited" | "restricted" | "parse" | "source";
type Bucket = {
  hour: number;
  success: number;
  failure: number;
  nonempty: number;
  titleSamples?: number;
  titleMatches?: number;
  exactSamples?: number;
  exactMatches?: number;
  elapsedMs: number;
  maxMs: number;
  histogram: number[];
};
type OperationRecord = {
  buckets: Bucket[];
  consecutiveFailures: number;
  failureSince?: number;
  consecutiveSuccesses: number;
  lastSuccessAt?: number;
  lastFailureAt?: number;
  lastError?: Category;
  cooldownUntil?: number;
  cooldownLevel: number;
  degraded?: boolean;
  recoverySince?: number;
  lastProbeAt?: number;
  lastProbeResult?: "success" | "failure";
  retryAfterUntil?: number;
};
type QualityRecord = {
  version: string;
  operations: Partial<Record<QualityOperation, OperationRecord>>;
  recentEvents: string[];
  suspended?: boolean;
};
export type QualityEvent = {
  id?: string;
  operation: QualityOperation;
  elapsedMs: number;
  errorCode?: string;
  nonempty?: boolean;
  titleMatched?: boolean;
  exactTitle?: boolean;
  cancelled?: boolean;
  retryAfterUntil?: number;
};
const hourMs = 3_600_000;
const retentionMs = 7 * 24 * hourMs;
export type SearchIntent = "normal" | "probe" | "manual";
const backoffMs = [300_000, 1_800_000, 7_200_000, 43_200_000, 86_400_000, 604_800_000];
const recoveryMs = 300_000;
const delay = (level: number) => backoffMs[Math.min(backoffMs.length, Math.max(1, level)) - 1];
const isolated = (operation?: OperationRecord) => Boolean(operation?.cooldownLevel);
const latencyBounds = [250, 1000, 3000, 10000, 30000];
const emptyOperation = (): OperationRecord => ({
  buckets: [],
  consecutiveFailures: 0,
  consecutiveSuccesses: 0,
  cooldownLevel: 0,
});

function category(code?: string): Category | "excluded" | undefined {
  if (!code) return undefined;
  if (
    [
      "CANCELLED",
      "SOURCE_CAPABILITY_UNSUPPORTED",
      "SOURCE_SETTINGS_INVALID",
      "SOURCE_INTERACTION_EXPIRED",
      "SOURCE_NOT_LOADED",
      "UNSUPPORTED_RULE",
      "VALIDATION_ERROR",
    ].includes(code)
  )
    return "excluded";
  if (["PLUGIN_TIMEOUT", "TIMEOUT"].includes(code)) return "timeout";
  if (["PLUGIN_NETWORK_ERROR", "NETWORK_ERROR"].includes(code)) return "network";
  if (["PLUGIN_RATE_LIMITED", "RATE_LIMITED"].includes(code)) return "limited";
  if (
    ["SOURCE_ACCESS_RESTRICTED", "SOURCE_LOGIN_FAILED", "CHALLENGE", "AUTH_REQUIRED"].includes(code)
  )
    return "restricted";
  if (["PARSE_MISMATCH", "PLUGIN_API_MISSING"].includes(code)) return "parse";
  return "source";
}

/** 仅接收分类结果和计数；参数、作品与错误原文不会进入持久化统计。 */
export class SourceQualityService {
  private readonly scope = new AsyncLocalStorage<AbortSignal>();
  private readonly calls = new AsyncLocalStorage<{
    kind: SourceKind;
    key: string;
    token: string;
    probe: boolean;
    match?: ReturnType<typeof titleMatcher>;
    controller: AbortController;
    retryAfterUntil?: number;
  }>();
  private readonly active = new Map<
    string,
    { kind: SourceKind; key: string; controller: AbortController; finished: Promise<void> }
  >();
  // 只用于同分未知源的轮换。被取消的请求不写质量样本，也不必每次从同一批源开始。
  private readonly lastStarted = new Map<string, number>();
  private closed = false;
  private networkFailures: Array<{ identity: string; time: number }> = [];

  constructor(
    private readonly db: StorageDatabase["sourceQuality"],
    private readonly now = Date.now,
  ) {}

  withSignal<T>(signal: AbortSignal | undefined, work: () => T): T {
    return signal ? this.scope.run(signal, work) : work();
  }
  get searching() {
    return this.active.size > 0;
  }
  currentSignal() {
    return this.scope.getStore();
  }

  /** 计划只排列候选；执行时在同一 SQLite 事务内检查时间、状态并占用额度。 */
  async executeSearch<T>(
    kind: SourceKind,
    key: string,
    intent: SearchIntent,
    signal: AbortSignal | undefined,
    timeoutMs: number,
    work: (signal: AbortSignal) => Promise<T>,
    firstPageKeyword?: string,
  ): Promise<T> {
    signal?.throwIfAborted();
    if (this.closed) throw new AppError("APP_CLOSING", "服务正在关闭");
    const controller = new AbortController();
    const token = randomUUID();
    const now = this.now();
    const probe = this.db.transaction(() => {
      const record = this.db.get<QualityRecord>(kind, key);
      if (record?.suspended) throw new AppError("SOURCE_NOT_LOADED", "源已停用");
      const operation = record?.operations.search;
      const guarded = isolated(operation);
      if (
        guarded &&
        (intent === "normal" || (intent === "probe" && (operation!.cooldownUntil ?? 0) > now))
      )
        throw new AppError("SOURCE_ISOLATED", "源处于隔离或恢复观察中，等待低频探测或显式重试");
      if ((operation?.retryAfterUntil ?? 0) > now)
        throw new AppError("SOURCE_ISOLATED", "上游限流等待时间尚未结束");
      if (
        guarded &&
        operation!.recoverySince !== undefined &&
        now - operation!.recoverySince < recoveryMs
      )
        throw new AppError("SOURCE_ISOLATED", "恢复验证需与首次成功至少间隔五分钟");
      if (
        !this.db.acquire(
          kind,
          key,
          token,
          guarded && intent === "probe",
          now,
          now + timeoutMs + 5000,
        )
      )
        throw new AppError("SOURCE_PROBE_BUSY", "该源正在执行或自动探测额度已占用，请稍后重试");
      if (guarded)
        this.db.update<QualityRecord>(kind, key, (value) => {
          const op = value!.operations.search!;
          op.lastProbeAt = now;
          op.lastProbeResult = undefined;
          // 已启动即预扣限频，取消、崩溃或实例网络异常都不能形成紧密重试。
          op.cooldownUntil =
            now + (op.recoverySince !== undefined ? recoveryMs : delay(op.cooldownLevel));
          return value;
        });
      return guarded;
    });
    const combined = AbortSignal.any([
      controller.signal,
      ...(signal ? [signal] : []),
      AbortSignal.timeout(timeoutMs),
    ]);
    let finish!: () => void;
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    this.active.set(token, { kind, key, controller, finished });
    const identity = `${kind}:${key}`;
    this.lastStarted.delete(identity);
    this.lastStarted.set(identity, now);
    if (this.lastStarted.size > 2000)
      this.lastStarted.delete(this.lastStarted.keys().next().value!);
    try {
      return await this.calls.run(
        {
          kind,
          key,
          token,
          probe,
          controller,
          match: firstPageKeyword?.trim() ? titleMatcher(firstPageKeyword) : undefined,
        },
        () => this.withSignal(combined, () => work(combined)),
      );
    } finally {
      this.active.delete(token);
      try {
        this.db.release(kind, key, token);
      } finally {
        finish();
      }
    }
  }

  setEnabled(kind: SourceKind, key: string, enabled: boolean) {
    if (Boolean(this.db.get<QualityRecord>(kind, key)?.suspended) !== !enabled)
      this.db.update<QualityRecord>(kind, key, (record) =>
        record ? { ...record, suspended: !enabled } : undefined,
      );
    if (!enabled) this.cancel(kind, key);
  }

  private cancel(kind: SourceKind, key: string) {
    for (const call of this.active.values())
      if (call.kind === kind && call.key === key) call.controller.abort();
  }

  close() {
    this.closed = true;
    for (const call of this.active.values()) call.controller.abort();
  }

  drain() {
    return Promise.all([...this.active.values()].map((call) => call.finished));
  }

  rateLimited(value: string | null) {
    const call = this.calls.getStore();
    if (call)
      call.retryAfterUntil =
        Math.max(call.retryAfterUntil ?? 0, retryAfterDeadline(value, this.now()) ?? 0) ||
        undefined;
  }

  register(kind: SourceKind, key: string, version: string, previousVersion?: string) {
    if (this.db.get<QualityRecord>(kind, key)?.version === version) return;
    const previous = this.db.get<QualityRecord>(kind, key);
    if (previousVersion && previous?.version === previousVersion) {
      this.db.update<QualityRecord>(kind, key, (current) =>
        current?.version === previousVersion ? { ...current, version } : current,
      );
      return;
    }
    this.cancel(kind, key);
    this.lastStarted.delete(`${kind}:${key}`);
    this.db.update<QualityRecord>(kind, key, (current) =>
      current?.version === version
        ? current
        : { version, operations: {}, recentEvents: [], suspended: current?.suspended },
    );
  }

  delete(kind: SourceKind, key: string) {
    this.cancel(kind, key);
    this.lastStarted.delete(`${kind}:${key}`);
    this.db.delete(kind, key);
  }

  version(kind: SourceKind, key: string) {
    return this.db.get<QualityRecord>(kind, key)?.version;
  }

  // 在原有执行边界每次只记一份样本，关键词、标题和作品列表均不入库。
  searchEvidence<T>(items: T[] | undefined, title: (item: T) => string) {
    const match = this.calls.getStore()?.match;
    const nonempty = !!items?.length;
    if (!nonempty || !match) return { nonempty };
    let best = 0;
    for (const item of items) {
      best = Math.max(best, match(title(item)));
      if (best === 2) break;
    }
    return { nonempty, titleMatched: best > 0, exactTitle: best === 2 };
  }

  record(kind: SourceKind, key: string, version: string, event: QualityEvent) {
    const call = this.calls.getStore();
    if (
      event.operation === "search" &&
      call &&
      (call.controller.signal.aborted || !this.db.owns(kind, key, call.token, this.now()))
    )
      return;
    const error = category(event.errorCode);
    if (event.cancelled || this.scope.getStore()?.aborted || error === "excluded") return;
    const now = this.now();
    if (error === "network" || error === "timeout") {
      this.networkFailures = this.networkFailures.filter((item) => item.time > now - 30_000);
      this.networkFailures.push({ identity: `${kind}:${key}`, time: now });
      this.networkFailures = this.networkFailures.slice(-100);
      if (new Set(this.networkFailures.map((item) => item.identity)).size >= 3) return;
    }
    const current = this.db.get<QualityRecord>(kind, key);
    // 删除、更新源之后迟到的旧调用不能重建记录或污染新规则。
    if (!current || current.version !== version) return;
    this.db.update<QualityRecord>(kind, key, (record) => {
      if (!record || record.version !== version || record.suspended) return record;
      if (event.operation === "search" && call && !this.db.owns(kind, key, call.token, now))
        return record;
      const value = record;
      const id = event.id;
      if (id && value.recentEvents.includes(id)) return value;
      if (id) value.recentEvents = [...value.recentEvents, id].slice(-128);
      const operation = value.operations[event.operation] ?? emptyOperation();
      operation.buckets = operation.buckets.filter((bucket) => bucket.hour > now - retentionMs);
      const hour = Math.floor(now / hourMs) * hourMs;
      let bucket = operation.buckets.find((item) => item.hour === hour);
      if (!bucket) {
        bucket = {
          hour,
          success: 0,
          failure: 0,
          nonempty: 0,
          elapsedMs: 0,
          maxMs: 0,
          histogram: [0, 0, 0, 0, 0, 0],
        };
        operation.buckets.push(bucket);
      }
      if (operation.consecutiveFailures >= 3) operation.degraded = true;
      if (error) {
        bucket.failure++;
        if (
          !operation.consecutiveFailures ||
          (!isolated(operation) && (operation.lastFailureAt ?? 0) < now - retentionMs)
        ) {
          operation.consecutiveFailures = 0;
          operation.degraded = false;
          operation.failureSince = now;
        }
        operation.consecutiveFailures++;
        if (operation.consecutiveFailures >= 3) operation.degraded = true;
        operation.consecutiveSuccesses = 0;
        operation.lastFailureAt = now;
        operation.lastError = error;
        const sustained =
          operation.consecutiveFailures >= 5 && now - operation.failureSince! >= 120_000;
        if (isolated(operation) || error === "limited" || sustained) {
          // 一次真实执行失败推进一级；排队、到期和统计过期均不推进或清空退避。
          operation.cooldownLevel = Math.min(backoffMs.length, operation.cooldownLevel + 1);
          operation.recoverySince = undefined;
          operation.retryAfterUntil =
            Math.max(
              operation.retryAfterUntil ?? 0,
              event.retryAfterUntil ?? call?.retryAfterUntil ?? 0,
            ) || undefined;
          operation.cooldownUntil = Math.max(
            now + delay(operation.cooldownLevel),
            operation.retryAfterUntil ?? 0,
          );
        }
        if (call?.probe) operation.lastProbeResult = "failure";
      } else {
        bucket.success++;
        if (event.nonempty) bucket.nonempty++;
        if (event.operation === "search" && event.nonempty && event.titleMatched !== undefined) {
          bucket.titleSamples = (bucket.titleSamples ?? 0) + 1;
          if (event.titleMatched) bucket.titleMatches = (bucket.titleMatches ?? 0) + 1;
          if (event.exactTitle !== undefined) {
            bucket.exactSamples = (bucket.exactSamples ?? 0) + 1;
            if (event.exactTitle) bucket.exactMatches = (bucket.exactMatches ?? 0) + 1;
          }
        }
        const elapsed = Number.isFinite(event.elapsedMs) ? Math.max(0, event.elapsedMs) : 0;
        bucket.maxMs = Math.max(bucket.maxMs, elapsed);
        bucket.elapsedMs += elapsed;
        const index = latencyBounds.findIndex((bound) => elapsed <= bound);
        bucket.histogram[index < 0 ? latencyBounds.length : index]++;
        operation.lastSuccessAt = now;
        operation.consecutiveFailures = 0;
        operation.failureSince = undefined;
        operation.consecutiveSuccesses++;
        if (operation.consecutiveSuccesses >= 2) operation.degraded = false;
        if (isolated(operation)) {
          if (operation.recoverySince === undefined) {
            operation.recoverySince = now;
            operation.cooldownUntil = now + recoveryMs;
          } else if (now - operation.recoverySince >= recoveryMs) {
            operation.cooldownLevel = 0;
            operation.degraded = false;
            operation.cooldownUntil = undefined;
            operation.recoverySince = undefined;
            operation.retryAfterUntil = undefined;
          }
        }
        if (call?.probe) operation.lastProbeResult = "success";
      }
      value.operations[event.operation] = operation;
      return value;
    });
  }

  snapshot(kind: SourceKind, key: string, version?: string) {
    const record = this.db.get<QualityRecord>(kind, key);
    const now = this.now();
    const operations = Object.entries(
      record?.version === (version ?? record?.version) ? (record?.operations ?? {}) : {},
    ).map(([name, item]) => {
      const buckets = item.buckets.filter((bucket) => bucket.hour > now - retentionMs);
      let successes = 0,
        failures = 0,
        nonempty = 0,
        titleSamples = 0,
        titleMatches = 0,
        exactSamples = 0,
        exactMatches = 0,
        elapsed = 0;
      const histogram = [0, 0, 0, 0, 0, 0];
      for (const bucket of buckets) {
        const weight = 2 ** (-(now - bucket.hour) / (24 * hourMs));
        successes += bucket.success * weight;
        failures += bucket.failure * weight;
        nonempty += bucket.nonempty * weight;
        titleSamples += (bucket.titleSamples ?? 0) * weight;
        titleMatches += (bucket.titleMatches ?? 0) * weight;
        exactSamples += (bucket.exactSamples ?? 0) * weight;
        exactMatches += (bucket.exactMatches ?? 0) * weight;
        elapsed += bucket.elapsedMs * weight;
        bucket.histogram.forEach((count, index) => (histogram[index] += count));
      }
      const samples = successes + failures;
      const reliability = (100 * (successes + 2)) / (samples + 4);
      const meanMs = successes ? elapsed / successes : 0;
      const speed = successes ? 100 / (1 + meanMs / 3000) : 50;
      // 空结果可用，但只有有效命中才能获得完整速度加分。
      const hitFactor = name === "search" ? (nonempty + 1) / (successes + 2) : 1;
      // 三个中性先验样本降低单次误判的影响。旧桶缺少匹配数据时维持原分。
      const relevance = (18 * (2 * titleMatches - titleSamples)) / (titleSamples + 3);
      // 旧样本没有同名证据，作者和模糊查询也可能没有完全同名的作品，只奖励已确认的同名命中。
      const exactBonus = (12 * exactMatches) / (exactSamples + 3);
      const score = Math.max(
        0,
        Math.min(
          100,
          Math.round(0.7 * reliability + 0.3 * speed * hitFactor + relevance + exactBonus),
        ),
      );
      const recentFailure = (item.lastFailureAt ?? 0) > now - retentionMs;
      const consecutiveFailures = recentFailure || isolated(item) ? item.consecutiveFailures : 0;
      const cooldownUntil = isolated(item)
        ? new Date(
            item.cooldownUntil ?? item.lastSuccessAt ?? item.lastFailureAt ?? 0,
          ).toISOString()
        : undefined;
      let state: "observing" | "normal" | "preferred" | "degraded" | "isolated" | "recovering" =
        "normal";
      if (isolated(item)) state = item.recoverySince !== undefined ? "recovering" : "isolated";
      else if (consecutiveFailures >= 3 || (item.degraded && recentFailure)) state = "degraded";
      else if (samples < 5) state = "observing";
      else if (score >= 75 && consecutiveFailures === 0) state = "preferred";
      const totalSuccess = buckets.reduce((sum, bucket) => sum + bucket.success, 0);
      const percentile = (p: number) => {
        let count = 0;
        const threshold = Math.ceil(totalSuccess * p);
        if (!threshold) return 0;
        const index = histogram.findIndex((value) => {
          count += value;
          return count >= threshold;
        });
        return (
          latencyBounds[index] ?? Math.ceil(Math.max(...buckets.map((bucket) => bucket.maxMs)))
        );
      };
      return {
        operation: name as QualityOperation,
        score,
        state,
        successCount: totalSuccess,
        failureCount: buckets.reduce((sum, bucket) => sum + bucket.failure, 0),
        ...(name === "search"
          ? {
              exactTitleSampleCount: buckets.reduce((sum, b) => sum + (b.exactSamples ?? 0), 0),
              exactTitleCount: buckets.reduce((sum, b) => sum + (b.exactMatches ?? 0), 0),
              titleSampleCount: buckets.reduce((n, b) => n + (b.titleSamples ?? 0), 0),
              titleMatchCount: buckets.reduce((n, b) => n + (b.titleMatches ?? 0), 0),
            }
          : {}),
        nonemptyCount: buckets.reduce((sum, bucket) => sum + bucket.nonempty, 0),
        consecutiveFailures,
        meanMs: Math.round(meanMs),
        p50Ms: percentile(0.5),
        p95Ms: percentile(0.95),
        lastSuccessAt: item.lastSuccessAt ? new Date(item.lastSuccessAt).toISOString() : undefined,
        lastFailureAt: item.lastFailureAt ? new Date(item.lastFailureAt).toISOString() : undefined,
        lastError: item.lastError,
        cooldownUntil,
        cooldownLevel: item.cooldownLevel,
        lastProbeAt:
          item.lastProbeAt !== undefined ? new Date(item.lastProbeAt).toISOString() : undefined,
        lastProbeResult: item.lastProbeResult,
      };
    });
    const search = operations.find((item) => item.operation === "search");
    const penalty = operations.some(
      (item) => item.operation === "download" && item.consecutiveFailures >= 3,
    )
      ? 15
      : 0;
    return {
      score: Math.max(0, (search?.score ?? 50) - penalty),
      state: search?.state ?? ("observing" as const),
      cooldownUntil: search?.cooldownUntil,
      cooldownLevel: search?.cooldownLevel ?? 0,
      lastProbeAt: search?.lastProbeAt,
      lastProbeResult: search?.lastProbeResult,
      checkedAt: new Date(now).toISOString(),
      operations,
    };
  }

  plan(
    kind: SourceKind,
    candidates: Array<{ key: string; version?: string }>,
    includeIsolated = false,
    preferences: Record<string, number> = {},
  ) {
    const scored = candidates.map((item) => ({
      ...item,
      quality: this.snapshot(kind, item.key, item.version),
    }));
    const guarded = (item: (typeof scored)[number]) =>
      ["isolated", "recovering"].includes(item.quality.state);
    const due = scored
      .filter((item) => guarded(item) && Date.parse(item.quality.cooldownUntil ?? "") <= this.now())
      .sort(
        (a, b) =>
          Date.parse(a.quality.lastProbeAt ?? a.quality.cooldownUntil!) -
          Date.parse(b.quality.lastProbeAt ?? b.quality.cooldownUntil!),
      );
    const probe = !includeIsolated ? due[0] : undefined;
    const skipped = scored.filter((item) => !includeIsolated && guarded(item) && item !== probe);
    // 搜索优先级独立于展示评分。用平滑后的非空率和速度估计快速命中的机会。
    const rank = (item: (typeof scored)[number]) => {
      const search = item.quality.operations.find((op) => op.operation === "search");
      // 有明确书名证据时才扣除不相关的非空结果，旧样本仍沿用原权重。
      const misses = (search?.titleSampleCount ?? 0) - (search?.titleMatchCount ?? 0);
      const hits = (search?.nonemptyCount ?? 0) - misses + 1;
      const attempts = (search?.successCount ?? 0) + (search?.failureCount ?? 0) + 2;
      const speed = 1 / (1 + (search?.successCount ? search.meanMs : 3000) / 1500);
      const exactRate = (search?.exactTitleCount ?? 0) / ((search?.exactTitleSampleCount ?? 0) + 3);
      const priority =
        0.5 * item.quality.score +
        12 * exactRate +
        ((50 * hits) / attempts) * speed +
        Math.min(10, preferences[item.key] ?? 0);
      const lastStarted =
        !search?.successCount && !search?.failureCount
          ? (this.lastStarted.get(`${kind}:${item.key}`) ?? 0)
          : 0;
      return { ...item, priority, lastStarted };
    };
    const queued = scored
      .filter((item) => !guarded(item))
      .map(rank)
      .sort((a, b) => b.priority - a.priority || a.lastStarted - b.lastStarted);
    // 探索从第二批开始，不抢占前三个候选。
    const exploring = queued
      .slice(3)
      .filter(
        (item) =>
          !item.lastStarted &&
          (item.quality.state === "observing" || item.quality.state === "degraded"),
      );
    if (exploring.length) {
      const probe = exploring[Math.floor(this.now() / 60_000) % exploring.length];
      const index = queued.indexOf(probe);
      if (index > 3) {
        queued.splice(index, 1);
        queued.splice(3, 0, probe);
      }
    }
    const selected = [
      ...queued,
      ...(includeIsolated ? scored.filter(guarded) : probe ? [probe] : []),
    ];
    return {
      sources: selected.map((item) => ({
        sourceKey: item.key,
        quality: item.quality,
        intent: (includeIsolated ? "manual" : guarded(item) ? "probe" : "normal") as SearchIntent,
      })),
      skipped: skipped.map((item) => ({
        sourceKey: item.key,
        cooldownUntil: item.quality.cooldownUntil!,
        reason:
          item.quality.state === "recovering" ? ("recovering" as const) : ("isolated" as const),
      })),
    };
  }
}

// 首批没有近期快速命中的记录时，提前给候补源机会，保持并发上限不变。
export function searchBoostDelay(
  sources: Array<{ sourceKey: string; quality?: ReturnType<SourceQualityService["snapshot"]> }>,
) {
  const fast = sources
    .slice(0, 3)
    .some((source) =>
      source.quality?.operations.some(
        (op) =>
          op.operation === "search" &&
          (op.exactTitleSampleCount ? (op.exactTitleCount ?? 0) > 0 : op.nonemptyCount > 0) &&
          op.meanMs <= 1000,
      ),
    );
  return fast ? 500 : 250;
}
