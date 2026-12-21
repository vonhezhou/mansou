import { expect, it, vi } from "vitest";
import { SearchPreviews } from "../src/routes/searchPreviews.js";
import { SearchService } from "../src/services/searchService.js";
import type { SourceRegistry } from "@mansou/core";

it("预览隔离身份、源与查询，取消和配置变更后迟到的请求不能回填", () => {
  let now = 0;
  const cache = new SearchPreviews(() => now);
  const ctrl = new AbortController();
  const open = (hash = "a", keyword = "书") =>
    cache.open({ kind: "token", hash }, "comic", keyword, new AbortController().signal)!;
  const item = {
    sourceKey: "one",
    sourceName: "一",
    result: { comics: [{ id: "1", title: "书" }] },
  };
  const inFlight = cache.open({ kind: "token", hash: "a" }, "comic", "书", ctrl.signal)!;
  inFlight.replace("one", item);
  ctrl.abort();
  inFlight.replace("one", undefined);
  expect(open().read(["one"])).toEqual([item]);
  expect(open("b").read(["one"])).toBeUndefined();
  expect(open("a", "其他").read(["one"])).toBeUndefined();
  expect(open().read(["two"])).toBeUndefined();
  expect(
    cache.open({ kind: "none" }, "comic", "书", new AbortController().signal)?.read(["one"]),
  ).toBeUndefined();
  const late = open();
  cache.clear();
  late.replace("one", item);
  expect(open().read(["one"])).toBeUndefined();
  open().replace("one", item);
  now += 120000;
  expect(open().read(["one"])).toBeUndefined();
  open().replace("one", { ...item, sourceName: "大".repeat(200000) });
  expect(open().read(["one"])).toBeUndefined();
});

it.each([
  ["书外传", 5],
  ["书", 4],
] as const)("首个非空结果为%s时，只有完全同名才结束扩容", async (title, count) => {
  vi.useFakeTimers();
  const keys = [..."abcdef"];
  const calls: string[] = [];
  const registry = {
    list: () => keys.map((key) => ({ key, name: key, capabilities: { search: true } })),
    get: (key: string) => ({
      search: async () => {
        calls.push(key);
        if (key !== "a") await new Promise((resolve) => setTimeout(resolve, 1200));
        return { comics: [{ id: key, title }] };
      },
    }),
  } as unknown as SourceRegistry;
  try {
    const work = new SearchService(registry).aggregatedSearch("书", keys);
    await vi.advanceTimersByTimeAsync(260);
    expect(calls).toHaveLength(count);
    await vi.runAllTimersAsync();
    expect(await work).toHaveLength(6);
  } finally {
    vi.useRealTimers();
  }
});
