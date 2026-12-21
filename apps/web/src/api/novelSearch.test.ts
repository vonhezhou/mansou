import { afterEach, expect, it, vi } from "vitest";
import { searchNovels } from "./novelSearch.js";
import { setCsrfToken } from "./client.js";

afterEach(() => {
  vi.unstubAllGlobals();
  setCsrfToken("");
});
const encoder = new TextEncoder();
const start = {
  type: "start",
  keyword: "凡人",
  page: 1,
  totalSources: 3,
  candidateSources: 3,
  skippedSources: [],
};
const source = (id: string, author = "测试作者") => ({
  type: "source",
  elapsedMs: 1,
  source: {
    sourceId: id,
    sourceName: id,
    status: "ok",
    elapsedMs: 1,
    books: [{ name: "凡人测试", author, bookUrl: `https://${id}.test/book` }],
  },
});
const complete = { type: "complete", elapsedMs: 3, cancelled: false };
const encode = (...events: unknown[]) =>
  encoder.encode(events.map((event) => JSON.stringify(event) + "\n").join(""));

it("逐源更新、合并来源，并正确解析跨网络分块的中文和多行事件", async () => {
  const bytes = encode(start, source("one"), source("two"), source("three", ""), complete);
  const updates: any[] = [];
  setCsrfToken("csrf-test");
  const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            // 每次一个字节，覆盖 UTF-8 字符和 JSON 行被截断的情况。
            for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
            controller.close();
          },
        }),
        { headers: { "content-type": "application/x-ndjson" } },
      ),
  );
  vi.stubGlobal("fetch", fetcher);
  await searchNovels("凡人", 1, (result) => updates.push(result));
  expect(updates.map((result) => result.completedSources)).toEqual([0, 1, 2, 3, 3]);
  expect(updates[1].results[0].origins).toHaveLength(1);
  expect(updates[2].results[0].origins).toHaveLength(2);
  expect(updates[3].results).toHaveLength(2);
  expect(new Headers(fetcher.mock.calls[0][1]?.headers).get("x-csrf-token")).toBe("csrf-test");
  expect(fetcher.mock.calls[0][1]?.credentials).toBe("same-origin");
});

it.each(["断开", "错误事件", "损坏数据"])("%s 保留已经推送的结果并报告失败", async (mode) => {
  const bytes = encode(start, source("one"));
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(bytes);
              if (mode === "错误事件")
                controller.enqueue(encode({ type: "error", message: "搜索故障" }));
              if (mode === "损坏数据") controller.enqueue(encoder.encode("invalid\n"));
              controller.close();
            },
          }),
          { headers: { "content-type": "application/x-ndjson" } },
        ),
    ),
  );
  const updates: any[] = [];
  await expect(searchNovels("凡人", 1, (result) => updates.push(result))).rejects.toThrow();
  expect(updates.at(-1).completedSources).toBe(1);
  expect(updates.at(-1).results[0].name).toBe("凡人测试");
});

it("取消时释放未结束的响应读取，停止后续更新", async () => {
  const cancel = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(encode(start, source("one")));
            },
            cancel,
          }),
          { headers: { "content-type": "application/x-ndjson" } },
        ),
    ),
  );
  const controller = new AbortController();
  const updates: any[] = [];
  await expect(
    searchNovels(
      "凡人",
      1,
      (result) => {
        updates.push(result);
        if (result.completedSources) controller.abort();
      },
      controller.signal,
    ),
  ).rejects.toThrow();
  expect(updates).toHaveLength(2);
  expect(cancel).toHaveBeenCalledOnce();
});

it("全部源冷却时接受零执行完成，并保留候选和跳过信息供重试", async () => {
  const skippedSources = [
    {
      sourceKey: "cooling",
      sourceName: "冷却源",
      cooldownUntil: new Date(Date.now() + 60000).toISOString(),
    },
  ];
  const fetcher = vi.fn<(input: unknown, init?: RequestInit) => Promise<Response>>(
    async () =>
      new Response(
        encode({ ...start, totalSources: 0, candidateSources: 1, skippedSources }, complete),
        { headers: { "content-type": "application/x-ndjson" } },
      ),
  );
  vi.stubGlobal("fetch", fetcher);
  const updates: any[] = [];
  await searchNovels("测试", 1, (value) => updates.push(value), undefined, true);
  expect(updates.at(-1)).toMatchObject({
    totalSources: 0,
    candidateSources: 1,
    completedSources: 0,
    skippedSources,
  });
  expect(JSON.parse(fetcher.mock.calls[0][1]?.body as string).includeIsolated).toBe(true);
});

it("服务器预览与实时结果分开合并，不计入完成数或污染实时来源", async () => {
  const bytes = encode(
    {
      ...start,
      totalSources: 2,
      candidateSources: 2,
      cachedSources: [source("one", "旧作者").source],
    },
    source("two", "其他作者"),
    source("one", "新作者"),
    complete,
  );
  vi.stubGlobal(
    "fetch",
    async () => new Response(bytes, { headers: { "content-type": "application/x-ndjson" } }),
  );
  const updates: unknown[] = [];
  await searchNovels("凡人", 1, (result, preview) =>
    updates.push([
      result.completedSources,
      result.results.at(-1)?.author,
      preview?.results.at(-1)?.author,
    ]),
  );
  expect(updates).toEqual([
    [0, undefined, "旧作者"],
    [1, "其他作者", "旧作者"],
    [2, "新作者", undefined],
    [2, "新作者", undefined],
  ]);
});
