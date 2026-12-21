import { afterEach, expect, it, vi } from "vitest";
import { speedInfo } from "./useSourceSpeed.js";
import { measureSources } from "../../api/sourceSpeed.js";
afterEach(() => vi.unstubAllGlobals());

it("仅将有命中且无异常的成功耗时用于速度排序和预热", () => {
  const stats = {
    operation: "search" as const,
    state: "normal" as const,
    score: 70,
    successCount: 1,
    nonemptyCount: 1,
    failureCount: 0,
    consecutiveFailures: 0,
    meanMs: 800,
    p50Ms: 1000,
    p95Ms: 1000,
  };
  const info = (changes: Partial<typeof stats>) =>
    speedInfo({
      state: "normal",
      score: 70,
      checkedAt: "",
      operations: [{ ...stats, ...changes }],
    });
  expect(info({})).toMatchObject({ rank: 800, tier: "极速" });
  expect(info({ nonemptyCount: 0 }).usable).toBe(false);
  expect(info({ consecutiveFailures: 2 })).toMatchObject({ rank: Infinity, tier: "异常" });
  expect([1000, 2000, 5000, 10000, 10001].map((meanMs) => info({ meanMs }).tier)).toEqual([
    "快速",
    "普通",
    "缓慢",
    "缓慢",
    "异常",
  ]);
});

it.each(["断流", "重复", "提前结束"])("测速%s时保留已返回的结果且不报告完成", async (mode) => {
  const row = { type: "result", sourceKey: "a", status: "empty", count: 0, elapsedMs: 123 };
  const lines: unknown[] = [{ type: "start", total: 2 }, row];
  if (mode === "重复") lines.push(row);
  if (mode === "提前结束") lines.push({ type: "complete" });
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(lines.map((item) => JSON.stringify(item)).join("\n"), {
        headers: { "content-type": "application/x-ndjson" },
      }),
  );
  const events: unknown[] = [];
  await expect(
    measureSources("comic", ["a", "b"], "test", new AbortController().signal, (event) =>
      events.push(event),
    ),
  ).rejects.toThrow(/测速/);
  expect(events).toEqual([row]);
});
