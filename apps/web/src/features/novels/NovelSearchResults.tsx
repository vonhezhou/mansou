import { titleOrder, byRelevance } from "../../lib/titleOrder.js";
import { useSourceCollapse } from "../../hooks/useSourceCollapse.js";
import { SourceResultGroup } from "../search/SourceResultGroup.js";
import { memo, useState, useMemo } from "react";
import type { NovelOrigin, NovelSearch } from "../../api/novels.js";
import { AsyncImage } from "../../app/AsyncImage.js";
import { Icon } from "../../app/Icon.js";
import { LoadingStatus } from "../../app/LoadingStatus.js";

type Book = NovelSearch["results"][number];
type Props = {
  result?: NovelSearch;
  searching: boolean;
  busy: boolean;
  error?: string;
  onOpen: (book: Book) => void;
  onPage: (page: number) => void;
};

const BookCard = memo(function BookCard({
  book,
  busy,
  onOpen,
}: {
  book: Book;
  busy: boolean;
  onOpen: Props["onOpen"];
}) {
  const cover = book.origins.find((origin) => origin.coverUrl)?.coverUrl;
  const file = book.origins[0]?.file;
  return (
    <button
      className="comic-card"
      disabled={busy}
      onClick={() => onOpen(book)}
      aria-label={`查看 ${book.name} 的详情`}
    >
      {cover ? (
        <AsyncImage src={cover} alt="" loading="lazy" />
      ) : (
        <span className="async-image" aria-hidden="true">
          <span className="image-placeholder">暂无封面</span>
        </span>
      )}
      <span className="comic-card-info">
        <span className="source-label">
          {book.origins.length > 1 ? `${book.origins.length} 个来源` : book.origins[0]?.sourceName}
        </span>
        <strong>{book.name}</strong>
        <span className="comic-subtitle">{book.author || "作者未知"}</span>
        {file && (
          <span className="comic-subtitle">
            {[file.format.toUpperCase(), file.language, file.publisher, file.year]
              .filter(Boolean)
              .join(" · ")}
          </span>
        )}
        <span className="comic-card-foot">
          {file ? "查看文件与下载" : "查看目录与下载"}
          <Icon name="chevron" size={15} />
        </span>
      </span>
    </button>
  );
});

// 流式搜索保留已返回源的对象引用，后续结果不必重复渲染此前的整组卡片。
const SourceResults = memo(function SourceResults({
  source,
  books,
  busy,
  onOpen,
  collapsed,
  onToggle,
}: {
  books: NovelSearch["sources"][number]["books"];
  source: NovelSearch["sources"][number];
  collapsed: boolean;
  onToggle: (key: string) => void;
  busy: boolean;
  onOpen: Props["onOpen"];
}) {
  return (
    <SourceResultGroup
      sourceKey={source.sourceId}
      sourceName={source.sourceName}
      status={`${source.books.length} 项`}
      collapsed={collapsed}
      onToggle={onToggle}
    >
      <div className="cards">
        {books.map((book) => {
          const origin: NovelOrigin = {
            ...book,
            sourceId: source.sourceId,
            sourceName: source.sourceName,
          };
          return (
            <BookCard
              key={book.bookUrl}
              book={{ name: book.name, author: book.author, origins: [origin] }}
              busy={busy}
              onOpen={onOpen}
            />
          );
        })}
      </div>
    </SourceResultGroup>
  );
});

export const NovelSearchResults = memo(function NovelSearchResults({
  result,
  searching,
  busy,
  error,
  onOpen,
  onPage,
}: Props) {
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [grouping, setGrouping] = useState<"grouped" | "flat">("grouped");
  const order = useMemo(
    () =>
      titleOrder(
        result?.keyword ?? "",
        (book: NovelSearch["sources"][number]["books"][number]) => book.name,
      ),
    [result?.keyword],
  );
  const groupedSources = byRelevance(
    result?.sources.filter((source) => source.status !== "error") ?? [],
    (source) => order.group(source.books).best,
  );
  const flatOrder = useMemo(
    () => titleOrder(result?.keyword ?? "", (book: Book) => book.name),
    [result?.keyword],
  );
  const collapse = useSourceCollapse(
    `${result?.keyword ?? ""}:${result?.page ?? 0}`,
    groupedSources.map((source) => source.sourceId),
  );
  const failed = result?.sources.filter((source) => source.status === "error") ?? [];
  const aggregate = (result?.totalSources ?? 0) > 1;
  return (
    <section
      className={`search-results ${layout === "list" ? "list-layout" : ""}`}
      aria-busy={searching}
    >
      <header className="result-toolbar">
        <div className="result-heading">
          <h2>{result ? "搜索结果" : "开始探索"}</h2>
          {result && (
            <>
              <span className="muted">
                「{result.keyword}」 · 第 {result.page} 页
              </span>
              <span className="muted" role="status">
                {result.results.length} 本 · {result.completedSources}/{result.totalSources}{" "}
                个源已返回 · 共 {result.candidateSources} 个候选源
              </span>
            </>
          )}
        </div>
        <div className="result-view-controls">
          {aggregate && grouping === "grouped" && groupedSources.length > 0 && (
            <button className="secondary-button" onClick={collapse.toggleAll}>
              {collapse.allCollapsed ? "全部展开" : "全部折叠"}
            </button>
          )}
          {aggregate && (
            <div className="segmented-control" role="group" aria-label="结果分组">
              {(["grouped", "flat"] as const).map((value) => (
                <button
                  key={value}
                  className={grouping === value ? "active" : ""}
                  aria-pressed={grouping === value}
                  onClick={() => setGrouping(value)}
                >
                  {value === "grouped" ? "按源分组" : "全部平铺"}
                </button>
              ))}
            </div>
          )}
          <div className="segmented-control view-toggle" role="group" aria-label="结果视图">
            {(["grid", "list"] as const).map((value) => (
              <button
                key={value}
                className={layout === value ? "active" : ""}
                aria-label={value === "grid" ? "网格视图" : "列表视图"}
                aria-pressed={layout === value}
                onClick={() => setLayout(value)}
              >
                <Icon name={value} size={18} />
              </button>
            ))}
          </div>
        </div>
      </header>
      {searching && <LoadingStatus label="正在搜索小说…" />}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {Boolean(result?.skippedSources?.length) && (
        <details className="search-source-errors">
          <summary>已跳过 {result!.skippedSources.length} 个隔离中的源</summary>
          <p>勾选“包含隔离源重试”后重新搜索可立即试搜。</p>
          <ul>
            {result!.skippedSources.map((source) => (
              <li key={source.sourceKey}>
                {source.sourceName ?? source.sourceKey} · 下次允许探测：{" "}
                {new Date(source.cooldownUntil).toLocaleString("zh-CN")}
              </li>
            ))}
          </ul>
        </details>
      )}
      {result?.sources.some((source) => source.probe) && (
        <p className="muted">本次包含一次到期恢复探测；成功后仍需再次验证才恢复普通搜索。</p>
      )}
      {result?.sources.some((source) => source.status === "skipped") && (
        <p role="status">部分已安排源因并发占用或隔离门禁跳过，未计为源失败。</p>
      )}
      {failed.length > 0 && (
        <details className="search-source-errors">
          <summary>
            <span className="search-source-errors-title" role="status">
              {failed.length} 个源搜索失败
            </span>
            <span className="search-source-errors-hint">
              {result?.results.length ? "已有结果仍可正常查看" : "可稍后重试，或更换书源"}
            </span>
            <span className="search-source-errors-toggle">
              查看原因
              <Icon name="chevron" size={14} />
            </span>
          </summary>
          <ul>
            {failed.map((source) => (
              <li key={source.sourceId}>
                <strong>{source.sourceName}</strong>
                <p>{source.error?.message}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
      {!result && !searching && !error && (
        <div className="empty-state">
          <span className="empty-icon">
            <Icon name="search" size={28} />
          </span>
          <h2>从一本小说开始</h2>
          <p className="muted">输入书名或作者，搜索你已启用的书源。</p>
        </div>
      )}
      {result && !searching && !result.cancelled && !error && !result.results.length && (
        <p className="muted">本页没有小说结果，可以更换关键词或书源。</p>
      )}
      {result && aggregate && grouping === "grouped" ? (
        <div className="aggregate-results">
          {groupedSources.map((source) => (
            <SourceResults
              key={source.sourceId}
              source={source}
              books={order.group(source.books).items}
              busy={busy}
              onOpen={onOpen}
              collapsed={collapse.isCollapsed(source.sourceId)}
              onToggle={collapse.toggleSource}
            />
          ))}
        </div>
      ) : (
        <div className="cards">
          {result &&
            flatOrder
              .group(result.results)
              .items.map((book) => (
                <BookCard
                  key={JSON.stringify([
                    book.origins[0]?.sourceId,
                    book.origins[0]?.bookUrl,
                    book.name,
                    book.author,
                  ])}
                  book={book}
                  busy={busy}
                  onOpen={onOpen}
                />
              ))}
        </div>
      )}
      {result && (
        <div className="load-more">
          <span className="muted">
            第 {result.page} 页 · {result.results.length} 本
          </span>
          <button
            className="secondary-button"
            disabled={searching || result.page <= 1}
            onClick={() => onPage(result.page - 1)}
          >
            上一页
          </button>
          <button
            disabled={searching || result.page >= 1000}
            onClick={() => onPage(result.page + 1)}
          >
            下一页
          </button>
        </div>
      )}
    </section>
  );
});
