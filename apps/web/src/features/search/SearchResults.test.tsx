import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { SearchResults } from "./SearchResults.js";
import { NovelSearchResults } from "../novels/NovelSearchResults.js";
import type { NovelSearch } from "../../api/novels.js";

it.each(["comic", "novel"])("%s：分源折叠、全部折叠及迟到结果保留折叠状态", async (kind) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const open = vi.fn();
  const renderResults = (keys: string[], keyword = "测试", flat = false) => {
    if (kind === "comic")
      return (
        <SearchResults
          busy={false}
          sourceKey="a"
          keyword={keyword}
          searchMode="aggregate"
          aggregateResultLayout={flat ? "flat" : "grouped"}
          results={[]}
          hasSearched
          searchPage={1}
          canLoadMore={false}
          onAggregateResultLayoutChange={vi.fn()}
          onLoadMore={vi.fn()}
          onOpenComic={open}
          aggregatedResults={keys.map((key) => ({
            sourceKey: key,
            sourceName: key,
            result: { comics: [{ id: key, title: `作品${key}` }] },
          }))}
        />
      );
    const result: NovelSearch = {
      keyword,
      page: 1,
      elapsedMs: 0,
      cancelled: false,
      totalSources: 3,
      completedSources: keys.length,
      candidateSources: 3,
      skippedSources: [],
      results: keys.map((key) => ({ name: `作品${key}`, author: "作者", origins: [] })),
      sources: keys.map((key) => ({
        sourceId: key,
        sourceName: key,
        status: "ok",
        elapsedMs: 0,
        books: [{ name: `作品${key}`, author: "作者", bookUrl: `https://test/${key}` }],
      })),
    };
    return (
      <NovelSearchResults
        result={result}
        searching={false}
        busy={false}
        onOpen={open}
        onPage={vi.fn()}
      />
    );
  };
  const render = async (node: ReactNode) => {
    await act(async () => root.render(node));
  };
  const click = async (text: string) => {
    const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
      (button) => button.textContent === text || button.getAttribute("aria-label") === text,
    );
    expect(button, text).toBeDefined();
    await act(async () => button!.click());
  };
  const cards = () => container.querySelectorAll(".comic-card").length;
  try {
    await render(renderResults(["a", "b"]));
    expect(cards()).toBe(2);
    await click("收起a的搜索结果");
    expect(cards()).toBe(1);
    expect(
      container.querySelector('[aria-label="展开a的搜索结果"]')?.getAttribute("aria-expanded"),
    ).toBe("false");
    await click("全部折叠");
    expect(cards()).toBe(0);
    await render(renderResults(["a", "b", "c"]));
    expect(cards()).toBe(0);
    expect(container.querySelectorAll(".aggregate-source")).toHaveLength(3);
    await click("展开b的搜索结果");
    expect(cards()).toBe(1);
    await click("查看 作品b 的详情");
    expect(open).toHaveBeenCalledOnce();
    await click("全部折叠");
    await click("全部展开");
    expect(cards()).toBe(3);
    await click("全部折叠");
    await render(renderResults(["a"], "新搜索"));
    expect(cards()).toBe(1);
    const titles = () =>
      [...container.querySelectorAll(".comic-card strong")].map((el) => el.textContent);
    const query = "作品 Ｂ";
    await render(renderResults(["a", "bc"], query));
    expect(titles()).toEqual(["作品bc", "作品a"]);
    await render(renderResults(["a", "bc", "b", "d"], query));
    expect(titles()).toEqual(["作品b", "作品bc", "作品a", "作品d"]);
    if (kind === "comic") await render(renderResults(["a", "bc", "b", "d"], query, true));
    else await click("全部平铺");
    expect(titles()).toEqual(["作品b", "作品bc", "作品a", "作品d"]);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
