import { afterEach, beforeEach, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createStorage } from "@mansou/storage";
import { SourceQualityService, searchBoostDelay } from "../src/services/sourceQuality.js";

let directory: string;
let db: ReturnType<typeof createStorage>;
let quality: SourceQualityService;
let now: number;
beforeEach(() => {
  directory = mkdtempSync(path.join(os.tmpdir(), "mansou-quality-"));
  db = createStorage(directory);
  now = Date.UTC(2026, 10, 15);
  quality = new SourceQualityService(db.sourceQuality, () => now);
  quality.register("comic", "source", "v1");
});
afterEach(() => {
  db.close();
  rmSync(directory, { recursive: true, force: true });
});
const record = (errorCode?: string, id?: string) =>
  quality.record("comic", "source", "v1", {
    id,
    operation: "search",
    elapsedMs: 100,
    errorCode,
  });

it("空结果记可用成功，取消与能力错误排除，重复事件幂等且错误原文不入库", () => {
  record(undefined, "once");
  record("SECRET-TOKEN", "once");
  record("CANCELLED");
  record("SOURCE_CAPABILITY_UNSUPPORTED");
  record("UNSUPPORTED_RULE");
  expect(quality.snapshot("comic", "source").operations[0]).toMatchObject({
    successCount: 1,
    failureCount: 0,
    nonemptyCount: 0,
  });
  record("SECRET-TOKEN");
  expect(JSON.stringify(db.sourceQuality.get("comic", "source"))).not.toContain("SECRET-TOKEN");
});

it("异步作用域内取消的漫画调用不计失败", async () => {
  const controller = new AbortController();
  await quality.withSignal(controller.signal, async () => {
    await Promise.resolve();
    controller.abort();
    record("PLUGIN_TIMEOUT");
  });
  expect(quality.snapshot("comic", "source").operations).toEqual([]);
});

it("持续失败降级、冷却、重启恢复，试搜连续成功后恢复", () => {
  for (let index = 0; index < 3; index++) {
    record("PLUGIN_SOURCE_ERROR");
    now += 30_000;
  }
  expect(quality.snapshot("comic", "source").state).toBe("degraded");
  record("PLUGIN_SOURCE_ERROR");
  now += 30_000;
  record("PLUGIN_SOURCE_ERROR");
  const until = quality.snapshot("comic", "source").cooldownUntil;
  expect(quality.snapshot("comic", "source").state).toBe("isolated");
  db.close();
  db = createStorage(directory);
  quality = new SourceQualityService(db.sourceQuality, () => now);
  expect(quality.snapshot("comic", "source").cooldownUntil).toBe(until);
  now += 300_001;
  expect(quality.plan("comic", [{ key: "source" }]).sources).toHaveLength(1);
  record();
  expect(quality.snapshot("comic", "source").state).toBe("recovering");
  now += 300_000;
  record();
  expect(quality.snapshot("comic", "source").state).not.toBe("degraded");
});

it("限流立即冷却，人工包含可试搜，登录受限保留分类", () => {
  record("PLUGIN_RATE_LIMITED");
  expect(quality.plan("comic", [{ key: "source" }]).skipped).toHaveLength(1);
  expect(quality.plan("comic", [{ key: "source" }], true).sources).toHaveLength(1);
  quality.register("comic", "source", "v2");
  quality.record("comic", "source", "v2", {
    operation: "search",
    elapsedMs: 1,
    errorCode: "SOURCE_LOGIN_FAILED",
  });
  expect(quality.snapshot("comic", "source").operations[0].lastError).toBe("restricted");
});

it("源类型和规则版本隔离，删除后迟到调用不能重建，内容统计与搜索分开", () => {
  record();
  quality.register("comic", "source", "v2");
  record("PLUGIN_TIMEOUT");
  expect(quality.snapshot("comic", "source").operations).toEqual([]);
  quality.register("novel", "source", "v1");
  quality.record("novel", "source", "v1", { operation: "content", elapsedMs: 10 });
  expect(quality.snapshot("novel", "source").operations[0].operation).toBe("content");
  expect(quality.snapshot("comic", "source").operations).toEqual([]);
  quality.delete("novel", "source");
  quality.record("novel", "source", "v1", { operation: "search", elapsedMs: 1 });
  expect(db.sourceQuality.get("novel", "source")).toBeUndefined();
});

it("时间桶与去重窗口有界，过期统计及失败状态退出评分", () => {
  for (let index = 0; index < 200; index++) {
    record(undefined, String(index));
    now += 3_600_000;
  }
  const stored = db.sourceQuality.get<any>("comic", "source");
  expect(stored.operations.search.buckets.length).toBeLessThanOrEqual(168);
  expect(stored.recentEvents).toHaveLength(128);
  now += 8 * 24 * 3_600_000;
  expect(quality.snapshot("comic", "source").operations[0]).toMatchObject({
    successCount: 0,
    failureCount: 0,
    state: "observing",
  });
});

it("集中网络故障不会把所有源推入持续失败状态", () => {
  for (const key of ["a", "b", "c"]) quality.register("comic", key, "v1");
  for (let round = 0; round < 6; round++) {
    for (const key of ["a", "b", "c"])
      quality.record("comic", key, "v1", {
        operation: "search",
        elapsedMs: 1,
        errorCode: "PLUGIN_NETWORK_ERROR",
      });
    now += 10_000;
  }
  for (const key of ["a", "b", "c"])
    expect(quality.snapshot("comic", key).state).not.toBe("isolated");
});

it("并发完成时计数完整，快速空结果的速度奖励低于有效命中", async () => {
  quality.register("comic", "hit", "v1");
  await Promise.all(
    Array.from({ length: 40 }, async () => {
      await Promise.resolve();
      record();
      quality.record("comic", "hit", "v1", { operation: "search", elapsedMs: 100, nonempty: true });
    }),
  );
  expect(quality.snapshot("comic", "source").operations[0].successCount).toBe(40);
  expect(quality.snapshot("comic", "hit").score).toBeGreaterThan(
    quality.snapshot("comic", "source").score,
  );
});

it("健康源优先，新源有探索名额，浏览器偏好不能解除冷却", () => {
  for (const key of ["fast", "slow", "new"]) quality.register("comic", key, "v1");
  for (let index = 0; index < 30; index++) {
    quality.record("comic", "fast", "v1", { operation: "search", elapsedMs: 100, nonempty: true });
    quality.record("comic", "slow", "v1", {
      operation: "search",
      elapsedMs: 30_000,
      nonempty: true,
    });
  }
  expect(
    quality.plan("comic", [{ key: "slow" }, { key: "fast" }, { key: "new" }]).sources[0].sourceKey,
  ).toBe("fast");
  record("PLUGIN_RATE_LIMITED");
  expect(quality.plan("comic", [{ key: "source" }], false, { source: 10 }).sources).toEqual([]);
});

it("小说真实 Worker 的限流会冷却，默认跳过并报告数量，显式重试可恢复", async () => {
  const { NovelEngineExecutor } = await import("../src/services/novels/engineExecutor.js");
  const { NovelSourceService } = await import("../src/services/novels/sourceService.js");
  let limited = true;
  let calls = 0;
  const fetcher: typeof fetch = async () => {
    calls++;
    return new Response(
      limited ? "limited" : '<div class="book"><a href="/book">测试小说</a></div>',
      { status: limited ? 429 : 200 },
    );
  };
  const engine = new NovelEngineExecutor(fetcher, 1000, db.novels, quality);
  const sources = new NovelSourceService(db.novels, fetcher, 1000, engine, quality);
  try {
    const state = sources.import([
      {
        bookSourceName: "质量测试",
        bookSourceUrl: "https://quality.test",
        searchUrl: "/search?q={{key}}",
        ruleSearch: { bookList: ".book", name: "a@text", bookUrl: "a@href" },
        ruleToc: { chapterList: "a", chapterName: "text", chapterUrl: "href" },
        ruleContent: { content: ".content@text" },
      },
    ]);
    const key = state.sources[0].id;
    const failed = await sources.search("测试", 1);
    expect(failed.sources[0].error?.code).toBe("RATE_LIMITED");
    expect(sources.state().sources[0].quality?.state).toBe("isolated");
    const updates: any[] = [];
    const skipped = await sources.search("测试", 1, undefined, undefined, (update) => {
      updates.push(update);
    });
    expect(skipped).toMatchObject({
      candidateSources: 1,
      totalSources: 0,
      completedSources: 0,
      skippedSources: [{ sourceKey: key }],
    });
    expect(updates[0]).toMatchObject({
      candidateSources: 1,
      totalSources: 0,
      skippedSources: [{ sourceKey: key }],
    });
    expect(calls).toBe(1);
    limited = false;
    const retry = await sources.search("测试", 1, undefined, undefined, undefined, true);
    expect(retry.results).toHaveLength(1);
    expect(retry.skippedSources).toEqual([]);
    expect(sources.state().sources[0].quality?.state).toBe("recovering");
    now += 300_000;
    await sources.search("测试", 1);
    expect(sources.state().sources[0].quality?.state).not.toBe("degraded");
    quality.delete("novel", key);
    new NovelSourceService(db.novels, fetcher, 1000, engine, quality);
    expect(quality.version("novel", key)).toBe(state.sources[0].hash);
    sources.deleteSource(key);
    expect(db.sourceQuality.get("novel", key)).toBeUndefined();
  } finally {
    await engine.close();
  }
});

it("受控快慢源基线中，排序提前有效结果且保留全量覆盖", async () => {
  const { searchAll } = await import("@mansou/novel-engine");
  const { vi } = await import("vitest");
  const keys = ["slow1", "slow2", "slow3", "fast"];
  for (const key of keys) {
    quality.register("comic", key, "v1");
    for (let index = 0; index < 30; index++)
      quality.record("comic", key, "v1", {
        operation: "search",
        elapsedMs: key === "fast" ? 10 : 1000,
        nonempty: key === "fast",
      });
  }
  vi.useFakeTimers();
  try {
    const measure = async (order: string[]) => {
      const started = Date.now();
      let firstResultMs = 0;
      let calls = 0;
      const work = searchAll(
        order.map((id) => ({
          id,
          supported: true,
          source: { bookSourceName: id, bookSourceUrl: `https://${id}.test` },
        })),
        "test",
        1,
        {
          concurrency: 3,
          timeoutMs: 2000,
          runSource: async (source) => {
            calls++;
            await new Promise((resolve) => setTimeout(resolve, source.id === "fast" ? 10 : 1000));
            return {
              sourceId: source.id,
              sourceName: source.id,
              status: "ok",
              elapsedMs: 1,
              books:
                source.id === "fast"
                  ? [{ name: "测试", author: "作者", bookUrl: "https://fast.test/book" }]
                  : [],
            };
          },
          onProgress: (update) => {
            if (update.source?.books.length && !firstResultMs) firstResultMs = Date.now() - started;
          },
        },
      );
      await vi.advanceTimersByTimeAsync(1100);
      const result = await work;
      return {
        firstResultMs,
        calls,
        results: result.results.length,
        completed: result.completedSources,
      };
    };
    const baseline = await measure(keys);
    const ranked = await measure(
      quality
        .plan(
          "comic",
          keys.map((key) => ({ key })),
        )
        .sources.map((source) => source.sourceKey),
    );
    expect(baseline).toEqual({ firstResultMs: 1010, calls: 4, results: 1, completed: 4 });
    expect(ranked).toEqual({ firstResultMs: 10, calls: 4, results: 1, completed: 4 });
  } finally {
    vi.useRealTimers();
  }
});

const execute = (intent: "normal" | "probe" | "manual", errorCode?: string) =>
  quality.executeSearch("comic", "source", intent, undefined, 1000, async () => record(errorCode));

it("长期隔离不随七天统计过期解除，失败探测按完整阶梯退避至七天", async () => {
  record("PLUGIN_RATE_LIMITED");
  const intervals = [
    300_000, 1_800_000, 7_200_000, 43_200_000, 86_400_000, 604_800_000, 604_800_000,
  ];
  for (let index = 0; index < intervals.length; index++) {
    const snapshot = quality.snapshot("comic", "source");
    expect(Date.parse(snapshot.cooldownUntil!) - now).toBe(intervals[index]);
    now = Date.parse(snapshot.cooldownUntil!);
    expect(quality.snapshot("comic", "source").state).toBe("isolated");
    await expect(execute("normal")).rejects.toMatchObject({ code: "SOURCE_ISOLATED" });
    await execute("probe", "PLUGIN_SOURCE_ERROR");
  }
  now += 8 * 86_400_000;
  expect(quality.snapshot("comic", "source")).toMatchObject({
    state: "isolated",
    cooldownLevel: 6,
  });
  expect(quality.plan("comic", [{ key: "source" }]).sources[0]).toMatchObject({ intent: "probe" });
});

it("恢复需间隔五分钟的两次成功，人工重试不能用连续点击解除隔离", async () => {
  record("PLUGIN_RATE_LIMITED");
  await execute("manual");
  expect(quality.snapshot("comic", "source").state).toBe("recovering");
  await expect(execute("manual")).rejects.toMatchObject({ code: "SOURCE_ISOLATED" });
  now += 300_000;
  await execute("probe", "PLUGIN_SOURCE_ERROR");
  expect(quality.snapshot("comic", "source")).toMatchObject({
    state: "isolated",
    cooldownLevel: 2,
  });
  await execute("manual");
  now += 300_000;
  await execute("probe");
  expect(quality.snapshot("comic", "source")).toMatchObject({ cooldownLevel: 0 });
  expect(quality.snapshot("comic", "source").state).not.toBe("isolated");
});

it("到期源每轮最多一个且公平轮转，不挤占正常源首批位置", async () => {
  for (const key of ["a", "b", "healthy"]) quality.register("comic", key, "v1");
  for (const key of ["a", "b"])
    quality.record("comic", key, "v1", {
      operation: "search",
      elapsedMs: 1,
      errorCode: "RATE_LIMITED",
    });
  now += 300_000;
  const candidates = ["a", "b", "healthy"].map((key) => ({ key }));
  const plan = quality.plan("comic", candidates);
  expect(plan.sources.map((source) => source.sourceKey)).toEqual(["healthy", "a"]);
  expect(plan.skipped).toHaveLength(1);
  await quality.executeSearch("comic", "a", "probe", undefined, 1000, async () => {});
  expect(quality.plan("comic", candidates).sources.map((source) => source.sourceKey)).toEqual([
    "healthy",
    "b",
  ]);
});

it("SQLite 跨连接共享漫画与小说自动额度，重复人工调用也互斥", async () => {
  const otherDb = createStorage(directory);
  const other = new SourceQualityService(otherDb.sourceQuality, () => now);
  other.register("novel", "book", "v1");
  record("PLUGIN_RATE_LIMITED");
  other.record("novel", "book", "v1", {
    operation: "search",
    elapsedMs: 1,
    errorCode: "RATE_LIMITED",
  });
  now += 300_000;
  let release!: () => void;
  const work = quality.executeSearch(
    "comic",
    "source",
    "probe",
    undefined,
    1000,
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  try {
    await expect(
      other.executeSearch("novel", "book", "probe", undefined, 1000, async () => {}),
    ).rejects.toMatchObject({ code: "SOURCE_PROBE_BUSY" });
    await expect(execute("manual")).rejects.toMatchObject({ code: "SOURCE_PROBE_BUSY" });
  } finally {
    release();
    await work;
    otherDb.close();
  }
});

it("租约过期后迟到成功不能恢复源或释放新占用，重启保持退避", async () => {
  record("PLUGIN_RATE_LIMITED");
  now += 300_000;
  let release!: () => void;
  const stale = quality.executeSearch("comic", "source", "probe", undefined, 1000, async () => {
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    record();
  });
  now += 300_000;
  const restarted = new SourceQualityService(db.sourceQuality, () => now);
  let finish!: () => void;
  const current = restarted.executeSearch(
    "comic",
    "source",
    "probe",
    undefined,
    1000,
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  release();
  await stale;
  await expect(
    restarted.executeSearch("comic", "source", "manual", undefined, 1000, async () => {}),
  ).rejects.toMatchObject({ code: "SOURCE_PROBE_BUSY" });
  expect(restarted.snapshot("comic", "source").state).toBe("isolated");
  finish();
  await current;
});

it("启动后取消保留本级限频，不计失败；停用、删除与规则更新使旧结果失效", async () => {
  record("PLUGIN_RATE_LIMITED");
  now += 300_000;
  const controller = new AbortController();
  await quality.executeSearch("comic", "source", "probe", controller.signal, 1000, async () => {
    controller.abort();
    record("PLUGIN_TIMEOUT");
  });
  expect(quality.snapshot("comic", "source")).toMatchObject({
    cooldownLevel: 1,
    operations: [{ failureCount: 1 }],
  });
  expect(quality.plan("comic", [{ key: "source" }]).sources).toEqual([]);
  await quality.executeSearch("comic", "source", "manual", undefined, 1000, async () => {
    quality.setEnabled("comic", "source", false);
    record();
  });
  await expect(execute("manual")).rejects.toMatchObject({ code: "SOURCE_NOT_LOADED" });
  quality.setEnabled("comic", "source", true);
  await quality.executeSearch("comic", "source", "manual", undefined, 1000, async () => {
    quality.register("comic", "source", "v2");
    record();
  });
  expect(quality.snapshot("comic", "source").operations).toEqual([]);
  await quality.executeSearch("comic", "source", "manual", undefined, 1000, async () => {
    quality.delete("comic", "source");
    record();
  });
  expect(db.sourceQuality.get("comic", "source")).toBeUndefined();
});

it("Retry-After 即使人工尝试也不能绕过，取其与本级退避中较晚的时间", async () => {
  await quality.executeSearch("comic", "source", "normal", undefined, 1000, async () => {
    quality.rateLimited("3600");
    record("PLUGIN_RATE_LIMITED");
  });
  expect(Date.parse(quality.snapshot("comic", "source").cooldownUntil!) - now).toBe(3_600_000);
  await expect(execute("manual")).rejects.toMatchObject({ code: "SOURCE_ISOLATED" });
  now += 3_600_000;
  await execute("probe");
  expect(quality.snapshot("comic", "source").state).toBe("recovering");
});

it("规则指纹忽略展示信息与字段顺序，同规则订阅更新保留隔离", async () => {
  const { sourceFingerprint } = await import("@mansou/novel-engine");
  const first = {
    bookSourceUrl: "https://book.test",
    bookSourceName: "旧名称",
    searchUrl: "/search",
    ruleSearch: { name: "a", bookList: ".book" },
  };
  const changedDisplay = {
    ruleSearch: { bookList: ".book", name: "a" },
    searchUrl: "/search",
    bookSourceUrl: "https://book.test",
    bookSourceName: "新名称",
    enabled: false,
    lastUpdateTime: 123,
  };
  expect(sourceFingerprint(first)).toBe(sourceFingerprint(changedDisplay));
  expect(sourceFingerprint({ ...first, searchUrl: "/new-search" })).not.toBe(
    sourceFingerprint(first),
  );
  record("PLUGIN_RATE_LIMITED");
  quality.register("comic", "source", "v2", "v1");
  expect(quality.snapshot("comic", "source").state).toBe("isolated");
  quality.register("comic", "source", "v3");
  expect(quality.snapshot("comic", "source").state).toBe("observing");
});

it("旧版退避记录升级后保持隔离，到期只允许探测", () => {
  db.sourceQuality.update<any>("comic", "source", () => ({
    version: "v1",
    recentEvents: [],
    operations: {
      search: {
        buckets: [],
        consecutiveFailures: 12,
        consecutiveSuccesses: 0,
        cooldownLevel: 7,
        cooldownUntil: now - 1,
        lastFailureAt: now - 8 * 86_400_000,
      },
    },
  }));
  expect(quality.snapshot("comic", "source")).toMatchObject({
    state: "isolated",
    cooldownLevel: 7,
  });
  expect(quality.plan("comic", [{ key: "source" }]).sources[0].intent).toBe("probe");
  // 旧实现首次成功会清空截止时间但保留退避等级，升级后仍须有自动探测入口。
  db.sourceQuality.update<any>("comic", "source", (record) => {
    delete record.operations.search.cooldownUntil;
    record.operations.search.consecutiveSuccesses = 1;
    record.operations.search.lastSuccessAt = now - 1;
    return record;
  });
  expect(quality.plan("comic", [{ key: "source" }]).sources[0].intent).toBe("probe");
});

it.each(["comic", "novel"] as const)(
  "%s 快速命中源优先于长期空结果，轮换探索不挤占前三名",
  (kind) => {
    const keys = ["empty", "a", "b", "c", "new1", "new2"];
    for (const key of keys) {
      quality.register(kind, key, "v1");
      if (key.startsWith("new")) continue;
      for (let i = 0; i < (key === "empty" ? 30 : 1); i++)
        quality.record(kind, key, "v1", {
          operation: "search",
          elapsedMs: key === "empty" ? 3000 : 300,
          nonempty: key !== "empty",
        });
    }
    for (let i = 0; i < 6; i++) {
      const plan = quality.plan(
        kind,
        keys.map((key) => ({ key })),
      );
      expect(plan.sources.slice(0, 3).map((item) => item.sourceKey)).toEqual(["a", "b", "c"]);
      expect(plan.sources).toHaveLength(keys.length);
      now += 60000;
    }
  },
);

it.each(["comic", "novel"] as const)(
  "%s 未知源按实际启动轮换，取消不计失败且偏好仍生效",
  async (kind) => {
    const candidates = [..."abcdef"].map((key) => ({ key }));
    for (const { key } of candidates) quality.register(kind, key, "v1");
    const plan = () => quality.plan(kind, candidates).sources;
    const first = plan().slice(0, 3);
    expect(searchBoostDelay(plan())).toBe(250);
    expect(plan().slice(0, 3)).toEqual(first);
    for (const { sourceKey } of first) {
      const controller = new AbortController();
      await quality.executeSearch(kind, sourceKey, "normal", controller.signal, 1000, async () => {
        controller.abort();
      });
      expect(quality.snapshot(kind, sourceKey).operations).toHaveLength(0);
    }
    expect(
      plan()
        .slice(0, 3)
        .map((row) => row.sourceKey),
    ).toEqual(["d", "e", "f"]);
    expect(quality.plan(kind, candidates, false, { a: 10 }).sources[0].sourceKey).toBe("a");
    quality.record(kind, "b", "v1", { operation: "search", elapsedMs: 600, nonempty: true });
    expect(plan()[0].sourceKey).toBe("b");
    expect(searchBoostDelay(plan())).toBe(500);
    expect(plan()).toHaveLength(6);
  },
);

it("多次返回无关书名的快源排在匹配源之后，历史非空记录不计为不匹配", () => {
  for (const [key, matched, ms] of [
    ["fast", false, 100],
    ["legacy", undefined, 100],
    ["relevant", true, 2000],
  ] as const) {
    quality.register("comic", key, "v1");
    for (let i = 0; i < 8; i++)
      quality.record("comic", key, "v1", {
        operation: "search",
        elapsedMs: ms,
        nonempty: true,
        titleMatched: matched,
      });
  }
  const order = quality.plan("comic", [{ key: "fast" }, { key: "relevant" }]);
  expect(order.sources.map((row) => row.sourceKey)).toEqual(["relevant", "fast"]);
  expect(quality.snapshot("comic", "legacy").score).toBeGreaterThan(
    quality.snapshot("comic", "fast").score,
  );
  expect(quality.snapshot("comic", "legacy").operations[0]).toMatchObject({
    titleSampleCount: 0,
    nonemptyCount: 8,
  });
  now += 8 * 24 * 3600000;
  expect(quality.snapshot("comic", "relevant").operations[0]).toMatchObject({
    titleSampleCount: 0,
    titleMatchCount: 0,
  });
});

it.each(["comic", "novel"] as const)(
  "%s 同次搜索只计一个最强匹配，旧样本不稀释同名率",
  async (kind) => {
    for (const key of ["partial", "exact"]) {
      quality.register(kind, key, "v1");
      quality.record(kind, key, "v1", {
        operation: "search",
        elapsedMs: 500,
        nonempty: true,
        titleMatched: true,
      });
      await quality.executeSearch(
        kind,
        key,
        "normal",
        undefined,
        1000,
        async () => {
          const titles = key === "exact" ? ["ABC 外传", "Ａ ＢＣ", "abc"] : ["ABC 外传"];
          quality.record(kind, key, "v1", {
            operation: "search",
            elapsedMs: 500,
            ...quality.searchEvidence(titles, (t) => t),
          });
        },
        "abc",
      );
    }
    const plan = quality.plan(kind, [{ key: "partial" }, { key: "exact" }]).sources;
    expect(plan[0].sourceKey).toBe("exact");
    expect(plan[0].quality.score).toBeGreaterThan(plan[1].quality.score);
    expect(plan[0].quality.operations[0]).toMatchObject({
      titleMatchCount: 2,
      exactTitleSampleCount: 1,
      exactTitleCount: 1,
    });
    expect(searchBoostDelay([plan[1]])).toBe(250);
    expect(searchBoostDelay(plan)).toBe(500);
  },
);
