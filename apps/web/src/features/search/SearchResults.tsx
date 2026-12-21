import { titleOrder, byRelevance } from "../../lib/titleOrder.js";
import { useSourceCollapse } from "../../hooks/useSourceCollapse.js";
import { SourceResultGroup } from "./SourceResultGroup.js";
import { LoadingStatus } from "../../app/LoadingStatus.js";
import { useState, useMemo } from "react";
import { Icon } from "../../app/Icon.js";
import type { Comic } from "@mansou/contracts";
import type { AggregatedSearchItem } from "../../types.js";
import { ComicCard } from "./ComicCard.js";

type SearchResultsProps = {
  busy: boolean;
  searchError?: string | null;
  searchCancelled?: boolean;
  interactionBusy?: boolean;
  pendingSourceKeys?: string[];
  sourceKey: string;
  sourceName?: string;
  keyword?: string;
  searchMode: "single" | "aggregate";
  aggregateResultLayout: "grouped" | "flat";
  results: Comic[];
  aggregatedResults: AggregatedSearchItem[];
  hasSearched: boolean;
  searchPage: number;
  searchMaxPage?: number;
  canLoadMore: boolean;
  onAggregateResultLayoutChange: (value: "grouped" | "flat") => void;
  onLoadMore: () => void;
  onOpenComic: (comic: Comic, sourceKey?: string) => void;
};

export function SearchResults(props: SearchResultsProps) {
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const order = useMemo(
    () => titleOrder(props.keyword ?? "", (comic: Comic) => comic.title),
    [props.keyword],
  );
  const groupedSources = byRelevance(
    props.aggregatedResults.flatMap((item) =>
      !item.skipped && item.result?.comics.length
        ? [{ ...item, comics: order.group(item.result.comics).items }]
        : [],
    ),
    (item) => order.rank(item.comics[0]!),
  );
  const collapse = useSourceCollapse(
    props.keyword ?? "",
    groupedSources.map((item) => item.sourceKey),
  );
  const skippedSources = props.aggregatedResults.filter((item) => item.skipped);
  const executingSources = props.aggregatedResults.length - skippedSources.length;
  const failedSources = props.aggregatedResults.filter((item) => item.error);
  const aggregateCount = props.aggregatedResults.reduce(
    (count, item) => count + (item.result?.comics.length ?? 0),
    0,
  );
  const flatAggregatedResults =
    props.aggregateResultLayout === "flat"
      ? byRelevance(
          props.aggregatedResults.flatMap((item) =>
            (item.result?.comics ?? []).map((comic) => ({
              comic,
              sourceKey: item.sourceKey,
              sourceName: item.sourceName,
            })),
          ),
          (row) => order.rank(row.comic),
        )
      : [];

  return (
    <section
      className={`search-results ${layout === "list" ? "list-layout" : ""}`}
      aria-busy={props.interactionBusy ?? props.busy}
    >
      <header className="result-toolbar">
        <div className="result-heading">
          <h2>{props.hasSearched ? "搜索结果" : "开始探索"}</h2>
          {props.hasSearched && props.keyword && (
            <span className="muted">
              「{props.keyword}」 ·{" "}
              {props.searchMode === "aggregate"
                ? "聚合搜索"
                : (props.sourceName ?? props.sourceKey)}
            </span>
          )}
          {props.hasSearched && (
            <span className="muted" role="status">
              已加载 {props.searchMode === "aggregate" ? aggregateCount : props.results.length}{" "}
              个结果
            </span>
          )}
        </div>
        <div className="result-view-controls">
          {props.searchMode === "aggregate" &&
            props.aggregateResultLayout === "grouped" &&
            groupedSources.length > 0 && (
              <button className="secondary-button" onClick={collapse.toggleAll}>
                {collapse.allCollapsed ? "全部展开" : "全部折叠"}
              </button>
            )}
          {props.searchMode === "aggregate" && props.hasSearched && (
            <div className="segmented-control" role="group" aria-label="结果分组">
              <button
                aria-pressed={props.aggregateResultLayout === "grouped"}
                className={props.aggregateResultLayout === "grouped" ? "active" : ""}
                onClick={() => props.onAggregateResultLayoutChange("grouped")}
              >
                按源分组
              </button>
              <button
                aria-pressed={props.aggregateResultLayout === "flat"}
                className={props.aggregateResultLayout === "flat" ? "active" : ""}
                onClick={() => props.onAggregateResultLayoutChange("flat")}
              >
                全部平铺
              </button>
            </div>
          )}
          <div className="segmented-control view-toggle" role="group" aria-label="结果视图">
            <button
              aria-label="网格视图"
              title="网格视图"
              aria-pressed={layout === "grid"}
              className={layout === "grid" ? "active" : ""}
              onClick={() => setLayout("grid")}
            >
              <Icon name="grid" size={17} />
            </button>
            <button
              aria-label="列表视图"
              title="列表视图"
              aria-pressed={layout === "list"}
              className={layout === "list" ? "active" : ""}
              onClick={() => setLayout("list")}
            >
              <Icon name="list" size={18} />
            </button>
          </div>
        </div>
      </header>
      {Boolean(props.pendingSourceKeys?.length) && (
        <LoadingStatus
          label={`正在搜索 ${props.pendingSourceKeys!.length} 个源，已完成 ${executingSources - props.pendingSourceKeys!.length}/${executingSources} 个源…`}
        />
      )}
      {props.aggregatedResults.some((source) => source.probe) && (
        <p className="muted">
          本次包含一次到期恢复探测；成功后进入恢复观察，尚未直接恢复普通搜索。
        </p>
      )}
      {props.searchError && (
        <div className="alert" role="alert">
          <p>搜索未完成：{props.searchError}</p>
          <p>
            {props.results.length > 0
              ? "已有结果已保留，请再次加载更多，或更换漫画源重新搜索。"
              : "请重试搜索，或更换漫画源。"}
          </p>
        </div>
      )}
      {skippedSources.length > 0 && (
        <details className="search-source-errors">
          <summary>已跳过 {skippedSources.length} 个隔离或暂不可执行的源</summary>
          <p>勾选“包含隔离源重试”后重新搜索可立即试搜。</p>
          <ul>
            {skippedSources.map((source) => (
              <li key={source.sourceKey}>
                {source.sourceName} · 下次允许探测：{" "}
                {source.cooldownUntil
                  ? new Date(source.cooldownUntil).toLocaleString("zh-CN")
                  : "等待执行额度"}
              </li>
            ))}
          </ul>
        </details>
      )}
      {props.searchMode === "aggregate" && failedSources.length > 0 && (
        <details className="search-source-errors">
          <summary>
            <span className="search-source-errors-title" role="status">
              {failedSources.length} 个源搜索失败
            </span>
            <span className="search-source-errors-hint">
              {aggregateCount > 0
                ? "已有结果仍可正常查看"
                : props.busy
                  ? "其他源仍在搜索中"
                  : "可稍后重试，或更换漫画源"}
            </span>
            <span className="search-source-errors-toggle">
              查看原因 <Icon name="chevron" size={14} />
            </span>
          </summary>
          <ul>
            {failedSources.map((item) => (
              <li key={item.sourceKey}>
                <strong>{item.sourceName}</strong>
                <p>{item.error}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
      {(props.searchCancelled || props.aggregatedResults.some((item) => item.cancelled)) && (
        <p className="muted" role="status">
          搜索已停止，已取得的结果会保留。
          {props.canLoadMore ? "可继续加载更多或重新搜索。" : "可重新搜索。"}
        </p>
      )}
      {props.busy &&
        (props.searchMode === "aggregate" ? aggregateCount === 0 : props.results.length === 0) && (
          <p className="muted" role="status">
            正在搜索，请稍候…
          </p>
        )}
      {!props.hasSearched && !props.busy && (
        <div className="empty-state">
          <span className="empty-icon">
            <Icon name="search" size={28} />
          </span>
          <h2>从一本漫画开始</h2>
          <p className="muted">输入名称，搜索你已启用的漫画源。</p>
        </div>
      )}
      {props.hasSearched &&
        !props.busy &&
        !props.searchError &&
        !props.searchCancelled &&
        props.searchMode === "single" &&
        props.results.length === 0 && <p className="muted">没有找到结果，可以更换关键词或源。</p>}
      {props.hasSearched &&
        !props.busy &&
        !props.searchError &&
        !props.searchCancelled &&
        props.searchMode === "aggregate" &&
        aggregateCount === 0 &&
        failedSources.length === 0 &&
        !props.aggregatedResults.some((item) => item.cancelled) && (
          <p className="muted">没有找到结果，可以更换关键词或源。</p>
        )}
      {props.searchMode === "single" && (
        <>
          <div className="cards">
            {order.group(props.results).items.map((comic) => (
              <ComicCard
                comic={comic}
                key={comic.id}
                sourceKey={props.sourceKey}
                sourceName={props.sourceName}
                onOpenComic={props.onOpenComic}
                busy={props.interactionBusy ?? props.busy}
              />
            ))}
          </div>
          {props.results.length > 0 && (
            <div className="load-more">
              <span className="muted">
                已加载 {props.results.length} 项
                {props.searchMaxPage
                  ? ` / 第 ${props.searchPage} 页，共 ${props.searchMaxPage} 页`
                  : ""}
              </span>
              <button onClick={props.onLoadMore} disabled={props.busy || !props.canLoadMore}>
                {props.busy ? "处理中…" : props.canLoadMore ? "加载更多" : "没有更多"}
              </button>
            </div>
          )}
        </>
      )}
      {props.searchMode === "aggregate" && props.aggregateResultLayout === "flat" && (
        <div className="cards">
          {flatAggregatedResults.map(({ comic, sourceKey, sourceName }) => (
            <ComicCard
              comic={comic}
              key={`${sourceKey}:${comic.id}`}
              sourceKey={sourceKey}
              sourceName={sourceName}
              onOpenComic={props.onOpenComic}
              busy={props.interactionBusy ?? props.busy}
            />
          ))}
        </div>
      )}
      {props.searchMode === "aggregate" && props.aggregateResultLayout === "grouped" && (
        <div className="aggregate-results">
          {groupedSources.map((item) => (
            <SourceResultGroup
              key={item.sourceKey}
              sourceKey={item.sourceKey}
              sourceName={item.sourceName}
              collapsed={collapse.isCollapsed(item.sourceKey)}
              onToggle={collapse.toggleSource}
              status={`${item.sourceKey} / ${props.pendingSourceKeys?.includes(item.sourceKey) ? "搜索中…" : `${item.comics.length} 项`}`}
            >
              <div className="cards">
                {item.comics.map((comic) => (
                  <ComicCard
                    comic={comic}
                    key={`${item.sourceKey}:${comic.id}`}
                    sourceKey={item.sourceKey}
                    sourceName={item.sourceName}
                    onOpenComic={props.onOpenComic}
                    busy={props.interactionBusy ?? props.busy}
                  />
                ))}
              </div>
            </SourceResultGroup>
          ))}
        </div>
      )}
    </section>
  );
}
