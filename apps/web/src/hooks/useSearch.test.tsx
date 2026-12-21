import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useSearch } from "./useSearch.js";
import { mansouApi } from "../api/mansou.js";
import type { Source } from "../types.js";

let state: ReturnType<typeof useSearch>;
let root: Root;
let container: HTMLDivElement;
const navigate = vi.fn();
const changeSource = vi.fn();
const changeDetailSource = vi.fn();
const runWith: Parameters<typeof useSearch>[0]["runWith"] = async (setLoading, task) => {
  setLoading(true);
  try {
    await task();
  } finally {
    setLoading(false);
  }
};
function Harness({
  sourceKey = "search-source",
  sources,
}: {
  sourceKey?: string;
  sources?: Source[];
}) {
  state = useSearch({
    runWith,
    sourceKey,
    sources,
    detailSourceKey: "detail-source",
    setSourceKey: changeSource,
    setDetailSourceKey: changeDetailSource,
    setActiveTab: navigate,
    loadDownloads: async () => {},
  });
  return null;
}
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<Harness />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
it("opens details without loading chapter images or changing the search source", async () => {
  vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "comic",
    title: "漫画",
    chapters: { chapter: "第一章" },
  });
  const pages = vi.spyOn(mansouApi, "episodePages").mockResolvedValue({ images: ["page.jpg"] });
  await act(async () => state.openComic({ id: "comic", title: "漫画" }, "detail-source"));
  expect(state.details?.comicId).toBe("comic");
  expect(pages).not.toHaveBeenCalled();
  expect(changeSource).not.toHaveBeenCalled();
  await act(async () => state.previewEpisode("chapter"));
  expect(pages).toHaveBeenCalledWith("detail-source", "comic", "chapter", expect.any(AbortSignal));
  expect(state.previewImages).toEqual(["page.jpg"]);
  await act(async () => state.closeDetails());
  expect(state.details).toBeNull();
  expect(state.previewImages).toEqual([]);
});
it("uses the current search source by default and preserves an explicit result source", async () => {
  const details = vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "comic",
    title: "漫画",
    chapters: {},
  });
  await act(async () => state.setKeyword("新的关键词"));
  await act(async () => root.render(<Harness sourceKey="another-source" />));
  await act(async () => state.openComic({ id: "comic", title: "漫画" }));
  expect(details).toHaveBeenLastCalledWith("another-source", "comic");
  await act(async () => state.closeDetails());
  await act(async () => state.openComic({ id: "comic", title: "漫画" }, "original-source"));
  expect(details).toHaveBeenLastCalledWith("original-source", "comic");
});

it("clears detail state when navigating to downloads so it cannot reopen on return", async () => {
  vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "comic",
    title: "漫画",
    chapters: { chapter: "第一章" },
  });
  vi.spyOn(mansouApi, "createDownload").mockResolvedValue({
    sourceKey: "source",
    comicId: "task",
  } as Awaited<ReturnType<typeof mansouApi.createDownload>>);
  await act(async () => state.openComic({ id: "comic", title: "漫画" }, "detail-source"));
  await act(async () => state.createDownload("all"));
  expect(navigate).toHaveBeenCalledWith("downloads");
  expect(state.details).toBeNull();
});

it("keeps failed downloads visible in the detail dialog", async () => {
  vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "comic",
    title: "漫画",
    chapters: { chapter: "第一章" },
  });
  vi.spyOn(mansouApi, "createDownload").mockRejectedValue(new Error("下载失败"));
  await act(async () => state.openComic({ id: "comic", title: "漫画" }, "detail-source"));
  await act(async () => state.createDownload("all"));
  expect(navigate).not.toHaveBeenCalled();
  expect(state.details?.comicId).toBe("comic");
  expect(state.downloadCreateStatus).toContain("失败 1");
  expect(state.downloadCreateStatus).toContain("下载失败");
});

it("keeps only failed chapters selected so retry does not resubmit successful chapters", async () => {
  vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "comic",
    title: "漫画",
    chapters: { a: "第一章", b: "第二章", c: "第三章" },
  });
  const create = vi
    .spyOn(mansouApi, "createDownload")
    .mockResolvedValueOnce({ sourceKey: "source", comicId: "a" } as Awaited<
      ReturnType<typeof mansouApi.createDownload>
    >)
    .mockRejectedValueOnce(new Error("漫画源请求超时"))
    .mockResolvedValue({ sourceKey: "source", comicId: "task" } as Awaited<
      ReturnType<typeof mansouApi.createDownload>
    >);
  await act(async () => state.openComic({ id: "comic", title: "漫画" }));
  await act(async () => state.selectEpisodes("all"));
  await act(async () => state.createDownload("selected"));
  expect(state.selectedEpisodeIds).toEqual(["b"]);
  expect(state.downloadCreateStatus).toContain("成功 2，失败 1");
  expect(state.downloadCreateStatus).toContain("第二章：漫画源请求超时");
  expect(state.downloadCreateStatus).toContain("已仅保留失败章节");
  expect(navigate).not.toHaveBeenCalled();
  await act(async () => state.createDownload("selected"));
  expect(create.mock.calls.map(([request]) => request.episodeId)).toEqual(["a", "b", "c", "b"]);
  expect(navigate).toHaveBeenCalledWith("downloads");
});

it("does not navigate or submit downloads when no chapters are selected", async () => {
  vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "comic",
    title: "漫画",
    chapters: { a: "第一章" },
  });
  const create = vi.spyOn(mansouApi, "createDownload");
  await act(async () => state.openComic({ id: "comic", title: "漫画" }));
  await act(async () => state.createDownload("selected"));
  expect(create).not.toHaveBeenCalled();
  expect(navigate).not.toHaveBeenCalled();
});

it("does not replace a new comic's selection when an old batch fails after closing details", async () => {
  vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "comic",
    title: "漫画",
    chapters: { a: "第一章", b: "第二章" },
  });
  const response = deferred<Awaited<ReturnType<typeof mansouApi.createDownload>>>();
  vi.spyOn(mansouApi, "createDownload").mockReturnValue(response.promise);
  await act(async () => state.openComic({ id: "comic", title: "漫画" }));
  await act(async () => state.toggleSelectedEpisode("a"));
  let pending: Promise<void>;
  await act(async () => {
    pending = state.createDownload("selected");
  });
  await act(async () => state.closeDetails());
  await act(async () => state.openComic({ id: "other", title: "另一本" }));
  await act(async () => state.toggleSelectedEpisode("b"));
  await act(async () => {
    response.reject(new Error("旧章节失败"));
    await pending;
  });
  expect(state.selectedEpisodeIds).toEqual(["b"]);
  expect(state.downloadCreateStatus).toBeNull();
  expect(navigate).not.toHaveBeenCalled();
});

it("shows pending details immediately and ignores a response after the dialog is closed", async () => {
  const response = deferred<Awaited<ReturnType<typeof mansouApi.comicDetails>>>();
  vi.spyOn(mansouApi, "comicDetails").mockReturnValue(response.promise);
  let opening: Promise<void>;
  await act(async () => {
    opening = state.openComic({ id: "slow", title: "慢请求" });
  });
  expect(state.pendingComic?.comic.title).toBe("慢请求");
  expect(state.loadingDetails).toBe(true);
  await act(async () => state.closeDetails());
  expect(state.pendingComic).toBeNull();
  expect(state.searchBusy).toBe(false);
  await act(async () => {
    response.resolve({ sourceKey: "source", comicId: "slow", title: "慢请求" });
    await opening;
  });
  expect(state.details).toBeNull();
});

it("keeps a failed detail dialog available for retry without showing an old request over the new one", async () => {
  const older = deferred<Awaited<ReturnType<typeof mansouApi.comicDetails>>>();
  const newer = deferred<Awaited<ReturnType<typeof mansouApi.comicDetails>>>();
  const load = vi
    .spyOn(mansouApi, "comicDetails")
    .mockReturnValueOnce(older.promise)
    .mockReturnValueOnce(newer.promise)
    .mockResolvedValue({ sourceKey: "source", comicId: "new", title: "新漫画" });
  let first: Promise<void>;
  let second: Promise<void>;
  await act(async () => {
    first = state.openComic({ id: "old", title: "旧漫画" });
  });
  await act(async () => state.closeDetails());
  await act(async () => {
    second = state.openComic({ id: "new", title: "新漫画" });
  });
  await act(async () => {
    older.resolve({ sourceKey: "source", comicId: "old", title: "旧漫画" });
    await first;
  });
  expect(state.loadingDetails).toBe(true);
  expect(state.details).toBeNull();
  await act(async () => {
    newer.reject(new Error("漫画源暂时限制访问"));
    await second;
  });
  expect(state.detailError).toBe("漫画源暂时限制访问");
  expect(state.pendingComic?.comic.id).toBe("new");
  expect(state.loadingDetails).toBe(false);
  await act(async () => state.openComic(state.pendingComic!.comic, state.pendingComic!.sourceKey));
  expect(load).toHaveBeenCalledTimes(3);
  expect(state.details?.comicId).toBe("new");
  expect(state.detailError).toBeNull();
  expect(state.pendingComic).toBeNull();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

it("switches to the submitted query immediately and exposes failures without stale results", async () => {
  const response = deferred<Awaited<ReturnType<typeof mansouApi.search>>>();
  vi.spyOn(mansouApi, "search")
    .mockResolvedValueOnce({ comics: [{ id: "old", title: "旧结果" }], maxPage: 2 })
    .mockReturnValueOnce(response.promise)
    .mockResolvedValueOnce({ comics: [] });
  await act(async () => state.setKeyword("旧关键词"));
  await act(async () => state.submitSearch());
  await act(async () => state.setKeyword("新关键词"));
  let pending: Promise<void>;
  await act(async () => {
    pending = state.submitSearch();
  });
  expect(state.searchQuery?.keyword).toBe("新关键词");
  expect(state.results).toEqual([]);
  expect(state.searching).toBe(true);
  expect(state.canLoadMore).toBe(false);
  await act(async () => {
    response.reject(new Error("源连接超时"));
    await pending;
  });
  expect(state.searchError).toBe("源连接超时");
  expect(state.searching).toBe(false);
  await act(async () => state.submitSearch());
  expect(state.searchError).toBeNull();
});

it("preserves results and the pagination cursor after a failed load, allowing retry", async () => {
  const search = vi
    .spyOn(mansouApi, "search")
    .mockResolvedValueOnce({ comics: [{ id: "one", title: "第一本" }], next: "cursor" })
    .mockRejectedValueOnce(new Error("分页超时"))
    .mockResolvedValueOnce({ comics: [{ id: "two", title: "第二本" }] });
  await act(async () => state.setKeyword("漫画"));
  await act(async () => state.submitSearch());
  await act(async () => state.loadMoreResults());
  expect(state.results.map((comic) => comic.id)).toEqual(["one"]);
  expect(state.searchPage).toBe(1);
  expect(state.canLoadMore).toBe(true);
  expect(state.searchError).toBe("分页超时");
  await act(async () => state.loadMoreResults());
  expect(search.mock.calls[2][2]).toEqual({ next: "cursor" });
  expect(state.results.map((comic) => comic.id)).toEqual(["one", "two"]);
  expect(state.searchError).toBeNull();
});

it("reports a cancelled single search and ignores a late failure", async () => {
  const response = deferred<Awaited<ReturnType<typeof mansouApi.search>>>();
  vi.spyOn(mansouApi, "search").mockReturnValue(response.promise);
  await act(async () => state.setKeyword("漫画"));
  let pending: Promise<void>;
  await act(async () => {
    pending = state.submitSearch();
  });
  await act(async () => state.cancelSearch());
  await act(async () => {
    response.reject(new Error("迟到错误"));
    await pending;
  });
  expect(state.searchCancelled).toBe(true);
  expect(state.searchError).toBeNull();
  expect(state.searching).toBe(false);
});

it("loads more using the submitted keyword and source after the controls change", async () => {
  const search = vi
    .spyOn(mansouApi, "search")
    .mockResolvedValueOnce({ comics: [{ id: "one", title: "第一本" }], maxPage: 2 })
    .mockResolvedValueOnce({ comics: [{ id: "two", title: "第二本" }], maxPage: 2 });
  await act(async () => state.setKeyword("  原关键词  "));
  await act(async () => state.submitSearch());
  await act(async () => state.setKeyword("未提交的新词"));
  await act(async () => root.render(<Harness sourceKey="another-source" />));
  await act(async () => state.loadMoreResults());
  expect(search).toHaveBeenNthCalledWith(
    2,
    "search-source",
    "原关键词",
    { page: 2 },
    expect.any(AbortSignal),
    "manual",
  );
  expect(state.searchQuery).toEqual({
    keyword: "原关键词",
    sourceKey: "search-source",
    mode: "single",
  });
  expect(state.results.map((comic) => comic.id)).toEqual(["one", "two"]);
});

it("does not issue a blank search", async () => {
  const search = vi.spyOn(mansouApi, "search");
  await act(async () => state.setKeyword("   "));
  await act(async () => state.submitSearch());
  expect(search).not.toHaveBeenCalled();
});

function comicStream() {
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  const cancel = vi.fn();
  const fetcher = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(
    async () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            stream = controller;
          },
          cancel,
        }),
        { headers: { "content-type": "application/x-ndjson" } },
      ),
  );
  vi.stubGlobal("fetch", fetcher);
  const send = (...events: unknown[]) =>
    stream.enqueue(
      new TextEncoder().encode(events.map((event) => JSON.stringify(event) + "\n").join("")),
    );
  return { send, cancel, fetcher, close: () => stream.close() };
}
const item = (sourceKey: string) => ({ sourceKey, sourceName: sourceKey });
const start = { type: "start", sources: [item("fast"), item("slow")] };
const hit = {
  type: "source",
  source: { ...item("fast"), result: { comics: [{ id: "fast", title: "快速结果" }] } },
};
const failed = { type: "source", source: { ...item("slow"), error: "源不可达" } };
async function chooseSources(...keys: string[]) {
  await act(async () => {
    state.setSearchMode("aggregate");
    state.setKeyword("漫画");
    for (const key of keys) state.toggleAggregateSource(key);
  });
}

it("单次请求逐源显示，隔离失败，重复搜索先展示缓存再用新结果替换", async () => {
  const { send, fetcher, close } = comicStream();
  await chooseSources("fast", "slow");
  let pending!: Promise<void>;
  await act(async () => {
    pending = state.submitSearch();
  });
  await act(async () => send(start, hit));
  expect(state.aggregatedResults[0].result?.comics[0].id).toBe("fast");
  expect(state.aggregatePendingKeys).toEqual(["slow"]);
  expect(state.searching).toBe(true);
  await act(async () => {
    send(failed, { type: "complete" });
    close();
    await pending;
  });
  expect(state.aggregatedResults[1].error).toBe("源不可达");
  expect(state.aggregatedResults[0].result?.comics).toHaveLength(1);
  expect(state.searching).toBe(false);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await act(async () => {
    pending = state.submitSearch();
  });
  await act(async () => send(start));
  expect(state.showingCached).toBe(true);
  expect(state.aggregatedResults[0].result?.comics[0].id).toBe("fast");
  expect(state.aggregatedResults[1].error).toBeUndefined();
  await act(async () => {
    send({ ...hit, source: { ...item("fast"), result: { comics: [] } } }, failed, {
      type: "complete",
    });
    close();
    await pending;
  });
  expect(state.showingCached).toBe(false);
  expect(state.aggregatedResults[0].result?.comics).toEqual([]);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("取消聚合搜索释放流、保留已完成结果并停止等待", async () => {
  const { send, cancel, fetcher } = comicStream();
  await chooseSources("fast", "slow");
  let pending!: Promise<void>;
  await act(async () => {
    pending = state.submitSearch();
  });
  await act(async () => send(start, hit));
  await act(async () => {
    state.cancelSearch();
    await pending;
  });
  expect(fetcher.mock.calls[0][1].signal?.aborted).toBe(true);
  expect(cancel).toHaveBeenCalledOnce();
  expect(state.searching).toBe(false);
  expect(state.aggregatePendingKeys).toEqual([]);
  expect(state.aggregatedResults[0].result?.comics[0].id).toBe("fast");
  expect(state.aggregatedResults[1].cancelled).toBe(true);
  expect(state.searchError).toBeNull();
});

it.each(["断流", "重复", "提前完成"])("漫画流异常时保留结果且不写缓存 %s", async (scenario) => {
  const { send, close } = comicStream();
  await chooseSources("fast", "slow");
  let pending!: Promise<void>;
  await act(async () => {
    pending = state.submitSearch();
  });
  await act(async () => {
    send(start, hit);
    if (scenario !== "断流") send(scenario === "重复" ? hit : { type: "complete" });
    close();
    await pending;
  });
  expect(state.searchError).toBeTruthy();
  expect(state.aggregatedResults[0].result?.comics).toHaveLength(1);
  await act(async () => {
    pending = state.submitSearch();
  });
  expect(state.showingCached).toBe(false);
  await act(async () => {
    state.cancelSearch();
    await pending;
  });
});

it("stops chapter counting, preserves completed counts and does not request remaining chapters", async () => {
  vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "book",
    title: "漫画",
    chapters: { a: "第一章", b: "第二章", c: "第三章" },
  });
  const pendingPages = deferred<Awaited<ReturnType<typeof mansouApi.episodePages>>>();
  const pages = vi
    .spyOn(mansouApi, "episodePages")
    .mockResolvedValueOnce({ images: ["one"] })
    .mockReturnValueOnce(pendingPages.promise);
  await act(async () => state.openComic({ id: "book", title: "漫画" }));
  let counting: Promise<void>;
  await act(async () => {
    counting = state.countAllPages();
  });
  expect(state.detailOperation).toContain("1/3");
  expect(pages).toHaveBeenCalledTimes(2);
  await act(async () => state.stopCounting());
  expect(pages.mock.calls[1][3]?.aborted).toBe(true);
  expect(state.countingPages).toBe(false);
  await act(async () => {
    pendingPages.resolve({ images: ["late"] });
    await counting;
  });
  expect(pages).toHaveBeenCalledTimes(2);
  expect(state.episodePageCounts).toEqual({ a: 1 });
  expect(state.detailSummary).toContain("统计已停止");
});

it("aborts a chapter preview on close and ignores its response after another comic opens", async () => {
  vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "book",
    title: "漫画",
    chapters: { a: "第一章" },
  });
  const response = deferred<Awaited<ReturnType<typeof mansouApi.episodePages>>>();
  const pages = vi.spyOn(mansouApi, "episodePages").mockReturnValue(response.promise);
  await act(async () => state.openComic({ id: "book", title: "漫画" }));
  let preview: Promise<void>;
  await act(async () => {
    preview = state.previewEpisode("a");
  });
  expect(state.detailOperation).toContain("第一章");
  await act(async () => state.closeDetails());
  expect(pages.mock.calls[0][3]?.aborted).toBe(true);
  expect(state.detailsBusy).toBe(false);
  await act(async () => state.openComic({ id: "other", title: "另一本" }));
  await act(async () => {
    response.resolve({ images: ["old-page"] });
    await preview;
  });
  expect(state.previewImages).toEqual([]);
  expect(state.episodePageCounts).toEqual({});
});

it("counts failed chapters as failures and retries only the chapters still missing counts", async () => {
  vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "book",
    title: "漫画",
    chapters: { a: "第一章", b: "第二章" },
  });
  const pages = vi
    .spyOn(mansouApi, "episodePages")
    .mockRejectedValueOnce(new Error("暂不可用"))
    .mockResolvedValueOnce({ images: ["b"] })
    .mockResolvedValueOnce({ images: ["a"] });
  await act(async () => state.openComic({ id: "book", title: "漫画" }));
  await act(async () => state.countAllPages());
  expect(state.episodePageCounts).toEqual({ b: 1 });
  expect(state.detailSummary).toContain("1 章失败");
  await act(async () => state.countAllPages());
  expect(pages.mock.calls.map((call) => call[2])).toEqual(["a", "b", "a"]);
  expect(state.episodePageCounts).toEqual({ a: 1, b: 1 });
});

it("exposes chapter preview errors in the detail state and clears them on a successful retry", async () => {
  vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "book",
    title: "漫画",
    chapters: { a: "第一章" },
  });
  vi.spyOn(mansouApi, "episodePages")
    .mockRejectedValueOnce(new Error("源暂不可用"))
    .mockResolvedValueOnce({ images: [] });
  await act(async () => state.openComic({ id: "book", title: "漫画" }));
  await act(async () => state.previewEpisode("a"));
  expect(state.detailWorkError).toBe("源暂不可用");
  expect(state.detailsBusy).toBe(false);
  await act(async () => state.previewEpisode("a"));
  expect(state.detailWorkError).toBeNull();
  expect(state.detailSummary).toContain("暂未返回图片");
});

it("keeps creating requested downloads in the background without redirecting after the dialog closes", async () => {
  vi.spyOn(mansouApi, "comicDetails").mockResolvedValue({
    sourceKey: "source",
    comicId: "book",
    title: "漫画",
    chapters: { a: "第一章" },
  });
  const response = deferred<Awaited<ReturnType<typeof mansouApi.createDownload>>>();
  vi.spyOn(mansouApi, "createDownload").mockReturnValue(response.promise);
  await act(async () => state.openComic({ id: "book", title: "漫画" }));
  let creating: Promise<void>;
  await act(async () => {
    creating = state.createDownload("all");
  });
  await act(async () => state.closeDetails());
  await act(async () => {
    response.resolve({ id: "task" } as Awaited<ReturnType<typeof mansouApi.createDownload>>);
    await creating;
  });
  expect(navigate).not.toHaveBeenCalled();
  expect(state.detailsBusy).toBe(false);
});

it("remembers submitted terms on failure, keeps pagination out of history, and persists deletion", async () => {
  const search = vi.spyOn(mansouApi, "search").mockRejectedValueOnce(new Error("源不可达"));
  await act(async () => state.setKeyword("  第一部  "));
  await act(async () => state.submitSearch());
  expect(state.searchHistory).toEqual(["第一部"]);
  search.mockResolvedValue({ comics: [], maxPage: 2 });
  await act(async () => state.setKeyword("第二部"));
  await act(async () => state.submitSearch());
  await act(async () => state.setKeyword("第一部"));
  await act(async () => state.submitSearch());
  await act(async () => state.loadMoreResults());
  expect(state.searchHistory).toEqual(["第一部", "第二部"]);
  await act(async () => state.removeSearchHistory("第一部"));
  await act(async () => root.render(<Harness key="reload-history" />));
  expect(state.searchHistory).toEqual(["第二部"]);
  await act(async () => state.clearSearchHistory());
  await act(async () => root.render(<Harness key="reload-cleared-history" />));
  expect(state.searchHistory).toEqual([]);
});

it("restores mode and multiple sources, prunes unavailable sources, and remembers an empty selection", async () => {
  localStorage.setItem(
    "mansou:search-preferences",
    JSON.stringify({
      sourceKey: "a",
      searchMode: "aggregate",
      aggregateSourceKeys: ["a", "removed", "no-search", "b"],
    }),
  );
  await act(async () => root.render(<Harness key="restore-preferences" />));
  expect(state.searchMode).toBe("aggregate");
  const sources = [
    { key: "b", name: "B", hasSearch: true },
    { key: "a", name: "A", hasSearch: true },
    { key: "no-search", name: "No search", hasSearch: false },
  ];
  await act(async () => state.syncAggregateSources(sources));
  expect(state.aggregateSourceKeys).toEqual(["a", "b"]);
  await act(async () => {
    state.toggleAggregateSource("a");
    state.toggleAggregateSource("b");
  });
  await act(async () => state.syncAggregateSources(sources));
  expect(state.aggregateSourceKeys).toEqual([]);
  await act(async () => root.render(<Harness key="restore-empty" />));
  await act(async () => state.syncAggregateSources(sources));
  expect(state.aggregateSourceKeys).toEqual([]);
});

it("selects or inverts only searchable sources and persists the resulting selection", async () => {
  const sources = [
    { key: "a", name: "A", hasSearch: true },
    { key: "b", name: "B", hasSearch: true },
    { key: "no-search", name: "No search", hasSearch: false },
  ];
  await act(async () => root.render(<Harness key="bulk" sources={sources} />));
  await act(async () => state.toggleAggregateSource("removed"));
  await act(async () => state.selectAggregateSources("all"));
  expect(state.aggregateSourceKeys).toEqual(["a", "b"]);
  await act(async () => state.toggleAggregateSource("a"));
  await act(async () => state.selectAggregateSources("invert"));
  expect(state.aggregateSourceKeys).toEqual(["a"]);
  await act(async () => root.render(<Harness key="restore-bulk" sources={sources} />));
  expect(state.aggregateSourceKeys).toEqual(["a"]);
  await act(async () => state.selectAggregateSources("all"));
  await act(async () => state.selectAggregateSources("invert"));
  expect(state.aggregateSourceKeys).toEqual([]);
  await act(async () => root.render(<Harness key="restore-bulk-empty" sources={sources} />));
  await act(async () => state.syncAggregateSources(sources));
  expect(state.aggregateSourceKeys).toEqual([]);
});

it("遵循服务端顺序，传递人工重试并保留冷却和探测冲突信息", async () => {
  const { send, fetcher, close } = comicStream();
  await chooseSources("a", "b", "cooling", "probe");
  await act(async () => state.setIncludeIsolated(true));
  let pending!: Promise<void>;
  await act(async () => {
    pending = state.submitSearch();
  });
  expect(fetcher.mock.calls[0][0]).toBe("/api/v1/search/stream");
  expect(JSON.parse(String(fetcher.mock.calls[0][1].body))).toMatchObject({
    sourceKeys: ["a", "b", "cooling", "probe"],
    includeIsolated: true,
    keyword: "漫画",
  });
  await act(async () => {
    send(
      {
        type: "start",
        sources: [
          item("b"),
          item("a"),
          { ...item("probe"), probe: true },
          { ...item("cooling"), skipped: true },
        ],
      },
      ...["a", "b"].map((key) => ({
        type: "source",
        source: { ...item(key), result: { comics: [] } },
      })),
      { type: "source", source: { ...item("probe"), probe: true, skipped: true, reason: "busy" } },
      { type: "complete" },
    );
    close();
    await pending;
  });
  expect(state.aggregatedResults).toMatchObject([
    { sourceKey: "b" },
    { sourceKey: "a" },
    { sourceKey: "probe", probe: true, skipped: true, reason: "busy" },
    { sourceKey: "cooling", skipped: true },
  ]);
  expect(state.aggregatePendingKeys).toEqual([]);
});

it("单源搜索只复用一分钟内同一源配置的首屏，过期或配置刷新后重新等待", async () => {
  let now = 1000;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const search = vi.spyOn(mansouApi, "search");
  await act(async () => state.setKeyword("书名"));
  for (const [time, cached] of [
    [1000, false],
    [60999, true],
    [120999, false],
    [121000, false],
  ] as const) {
    now = time;
    if (time === 121000)
      await act(async () =>
        root.render(
          <Harness
            sources={[{ key: "search-source", name: "更新后", version: "2", hasSearch: true }]}
          />,
        ),
      );
    const response = deferred<Awaited<ReturnType<typeof mansouApi.search>>>();
    search.mockReturnValueOnce(response.promise);
    let pending!: Promise<void>;
    await act(async () => {
      pending = state.submitSearch();
    });
    expect(state.showingCached).toBe(cached);
    expect(state.results).toHaveLength(cached ? 1 : 0);
    await act(async () => {
      response.resolve({ comics: [{ id: String(time), title: "书名" }] });
      await pending;
    });
    expect(state.results[0].id).toBe(String(time));
  }
});
