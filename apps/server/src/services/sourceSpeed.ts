import type { components } from "@mansou/contracts";
import { runSearchQueue } from "@mansou/novel-engine";
import type { StorageDatabase } from "@mansou/storage";
import { AppError } from "../errors.js";
import type { NovelSourceService } from "./novels/sourceService.js";
import type { SearchService } from "./searchService.js";
import type { SourceKind, SourceQualityService } from "./sourceQuality.js";
import type { SourceService } from "./sourceService.js";

type Event = components["schemas"]["SourceSpeedEvent"];
type Result = Extract<Event, { type: "result" }>;
type Candidate = { kind: SourceKind; key: string; group: string; quality?: Result["quality"] };
type Budget = { day: string; tested: string[] };
const limit = 20;
const identity = (source: Candidate) => source.kind + ":" + source.key;
function group(url: string | undefined, key: string) {
  try {
    return new URL(url ?? "").hostname || key;
  } catch {
    return key;
  }
}
function guarded(quality: Candidate["quality"]) {
  return quality?.state === "isolated" || quality?.state === "recovering";
}
export class SourceSpeedService {
  private manual?: AbortController;
  private automatic?: AbortController;
  private timer?: ReturnType<typeof setInterval>;
  private known = new Set<string>();
  private closed = false;

  constructor(
    private readonly storage: StorageDatabase,
    private readonly sources: SourceService,
    private readonly search: SearchService,
    private readonly novels: NovelSourceService,
    private readonly quality: SourceQualityService,
    private readonly downloading: () => boolean,
    private readonly onError: (error: unknown) => void,
    private readonly now = Date.now,
  ) {}

  private candidates(kind: SourceKind): Candidate[] {
    if (kind === "comic")
      return this.sources
        .list()
        .filter((s) => s.capabilities.search)
        .map((s) => ({
          kind,
          key: s.key,
          group: group(s.url, s.key),
          quality: s.quality,
        }));
    const { sources, subscriptions } = this.novels.state();
    const enabled = new Set(subscriptions.filter((s) => s.enabled).map((s) => s.id));
    return sources
      .filter(
        (s) => s.enabled && enabled.has(s.groupId) && s.searchSupported && s.downloadSupported,
      )
      .map((s) => ({ kind, key: s.id, group: group(s.url, s.id), quality: s.quality }));
  }
  private all() {
    return [...this.candidates("comic"), ...this.candidates("novel")];
  }

  private async measure(source: Candidate, keyword: string, signal: AbortSignal): Promise<Result> {
    const { kind, key: sourceKey } = source;
    const start = performance.now();
    const result = (status: Result["status"], count = 0, message?: string): Result => ({
      type: "result",
      sourceKey,
      status,
      count,
      message,
      elapsedMs: Math.round(performance.now() - start),
      quality: this.quality.snapshot(kind, sourceKey),
    });
    if (guarded(this.quality.snapshot(kind, sourceKey)))
      return result("skipped", 0, "隔离或恢复观察中");
    try {
      let count: number;
      if (kind === "comic") {
        const data = await this.search.search(sourceKey, keyword, undefined, undefined, signal);
        count = data.comics.length;
      } else {
        const data = await this.novels.search(keyword, 1, [sourceKey], signal);
        const row = data.sources[0];
        if (!row || row.status === "skipped") return result("skipped", 0, "隔离或正在使用");
        if (row.status === "error")
          throw new AppError(row.error?.code ?? "SOURCE_ERROR", "测速失败");
        count = row.books.length;
      }
      return result(count ? "hit" : "empty", count);
    } catch (error) {
      signal.throwIfAborted();
      const code = error instanceof Error && "code" in error ? String(error.code) : "";
      if (
        [
          "SOURCE_ISOLATED",
          "SOURCE_PROBE_BUSY",
          "SOURCE_NOT_LOADED",
          "SOURCE_NOT_FOUND",
          "VALIDATION_ERROR",
        ].includes(code)
      )
        return result("skipped", 0, "源已停用、隔离或正在使用");
      return result(
        "failed",
        0,
        code.includes("TIMEOUT")
          ? "请求超时"
          : code.includes("RATE_LIMITED")
            ? "请求受限"
            : code.includes("NETWORK")
              ? "连接失败"
              : "搜索失败",
      );
    }
  }

  async run(
    kind: SourceKind,
    keys: string[],
    keyword: string,
    signal: AbortSignal,
    send: (event: Event) => Promise<void>,
  ) {
    if (this.closed) throw new AppError("APP_CLOSING", "服务正在关闭");
    if (this.manual || this.automatic)
      throw new AppError("SOURCE_PROBE_BUSY", "已有测速正在执行，请稍后再试");
    const controller = (this.manual = new AbortController());
    const combined = AbortSignal.any([signal, controller.signal]);
    try {
      const available = new Map(this.candidates(kind).map((s) => [s.key, s]));
      const selected = [...new Set(keys)];
      await send({ type: "start", total: selected.length });
      await runSearchQueue(
        selected,
        {
          concurrency: 2,
          signal: combined,
          sourceGroup: (key) => available.get(key)?.group ?? key,
        },
        async (key) => {
          const source = available.get(key);
          if (!source || guarded(source.quality)) {
            await send({
              type: "result",
              sourceKey: key,
              status: "skipped",
              count: 0,
              elapsedMs: 0,
              message: source ? "隔离或恢复观察中" : "未启用、未加载或不支持搜索",
            });
          } else {
            await send({ type: "running", sourceKey: key });
            combined.throwIfAborted();
            const result = await this.measure(source, keyword, combined);
            if (!combined.aborted) await send(result);
          }
          return false;
        },
      );
      if (!combined.aborted) await send({ type: "complete" });
    } finally {
      controller.abort();
      this.manual = undefined;
    }
  }

  private budget(): Budget {
    const day = new Date(this.now()).toISOString().slice(0, 10);
    const saved = this.storage.getSetting<Budget>("source-speed-budget");
    return saved?.day === day ? saved : { day, tested: [] };
  }
  settings() {
    return {
      enabled: !!this.timer,
      used: this.budget().tested.length,
      dailyLimit: limit,
      active: !!this.automatic,
    };
  }
  start() {
    if (this.closed || this.timer || !this.storage.getSetting<boolean>("source-speed-enabled"))
      return;
    this.known = new Set(this.all().map(identity));
    this.timer = setInterval(() => {
      void this.tick().catch(this.onError);
    }, 5 * 60_000);
    this.timer.unref();
  }
  configure(enabled: boolean) {
    this.storage.setSetting("source-speed-enabled", enabled);
    if (enabled) this.start();
    else this.stop();
    return this.settings();
  }
  async tick() {
    if (
      !this.timer ||
      this.manual ||
      this.automatic ||
      this.quality.searching ||
      this.downloading()
    )
      return;
    const budget = this.budget();
    if (budget.tested.length >= limit) return;
    const hour = new Date(this.now()).getHours();
    const nightly = hour >= 2 && hour < 6;
    const candidates = this.all();
    const eligible = candidates.filter((source) => {
      if (guarded(source.quality) || budget.tested.includes(identity(source))) return false;
      const stats = source.quality?.operations.find((op) => op.operation === "search");
      return !stats?.successCount && !stats?.failureCount;
    });
    const fresh = eligible.filter((source) => !this.known.has(identity(source)));
    const pool = fresh.length ? fresh : nightly ? eligible : [];
    // 两类源交替分配，避免较大的源库独占每日额度。
    const kind = budget.tested.length % 2 ? "novel" : "comic";
    const source = pool.find((item) => item.kind === kind) ?? pool[0];
    if (!source) return;
    const id = identity(source);
    // 先扣额度再访问，服务重启或中途取消也不会重复使用本次额度。
    const reserved = this.storage.sourceQuality.transaction(() => {
      const current = this.budget();
      if (current.tested.length >= limit || current.tested.includes(id)) return false;
      current.tested.push(id);
      this.storage.setSetting("source-speed-budget", current);
      return true;
    });
    if (!reserved) return;
    this.known.add(id);
    const controller = (this.automatic = new AbortController());
    try {
      await this.measure(
        source,
        source.kind === "comic" ? "海贼王" : "凡人修仙传",
        controller.signal,
      );
    } catch (error) {
      if (!controller.signal.aborted) throw error;
    } finally {
      this.automatic = undefined;
    }
  }
  private stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.automatic?.abort();
    this.known.clear();
  }
  close() {
    this.closed = true;
    this.stop();
    this.manual?.abort();
  }
}
