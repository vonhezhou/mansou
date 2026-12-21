import { SearchCache } from "../../lib/searchCache.js";
import {
  addSearchHistory,
  readSearchHistory,
  saveSearchHistory,
} from "../../lib/searchPreferences.js";
import { recordSourceInterest, rememberInterestDownload } from "../../lib/sourceInterest.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { novelApi, type NovelOrigin, type NovelSearch } from "../../api/novels.js";
import { LoadingStatus } from "../../app/LoadingStatus.js";
import { useNovelCatalog } from "../../hooks/useNovelCatalog.js";
import type { NovelSourcesState } from "../../hooks/useNovelSources.js";
import type { TabKey } from "../../app/navigation.js";
import { SearchControls } from "../search/SearchControls.js";
import { NovelSearchResults } from "./NovelSearchResults.js";
import { NovelDetailsDialog } from "./NovelDetailsDialog.js";

export function NovelsView({
  sourceState,
  onNavigate,
  onDownloadCreated,
}: {
  sourceState: NovelSourcesState;
  onNavigate: (tab: TabKey) => void;
  onDownloadCreated: () => Promise<void>;
}) {
  const { state, busy: sourceBusy, error: sourceError } = sourceState;
  const { origin, catalog, loading, error: catalogError, load, close } = useNovelCatalog();
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string>();
  const creating = useRef(false);
  const selection = useRef(0);
  const interestSession = useRef(0);
  const [includeIsolated, setIncludeIsolated] = useState(false);
  const [searchHistory, setSearchHistory] = useState(() => readSearchHistory("novel"));
  useEffect(() => saveSearchHistory(searchHistory, "novel"), [searchHistory]);
  const [keyword, setKeyword] = useState("");
  const [result, setResult] = useState<NovelSearch>();
  const cache = useMemo(() => new SearchCache<NovelSearch>(), [state.sources, state.subscriptions]);
  const [showingCached, setShowingCached] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string>();
  const searchController = useRef<AbortController | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      searchController.current?.abort();
    };
  }, []);
  const { available, aggregateIds, searchSources } = useMemo(() => {
    const enabledGroups = new Set(
      state.subscriptions.filter((group) => group.enabled).map((group) => group.id),
    );
    const available = state.sources.filter(
      (source) =>
        source.enabled &&
        source.searchSupported &&
        source.downloadSupported &&
        enabledGroups.has(source.groupId),
    );
    return {
      available,
      aggregateIds: available.map((source) => source.id),
      searchSources: available.map((source) => ({
        key: source.id,
        name: source.name,
        hasSearch: true,
      })),
    };
  }, [state.sources, state.subscriptions]);
  const closeCatalog = useCallback(() => {
    selection.current++;
    close();
    setDownloadError(undefined);
  }, [close]);
  const runSearch = useCallback(
    async (page: number, term: string) => {
      if (!term.trim()) return;
      if (page === 1) setSearchHistory((current) => addSearchHistory(current, term));
      searchController.current?.abort();
      closeCatalog();
      const controller = new AbortController();
      searchController.current = controller;
      interestSession.current = Date.now();
      setSearching(true);
      setSearchError(undefined);
      const key = JSON.stringify([term.trim(), page, includeIsolated]);
      let cached = cache.get(key);
      const cachedIds = new Set(cached?.sources.map((row) => row.sourceId));
      setShowingCached(Boolean(cached));
      setResult(cached);
      let latest: NovelSearch | undefined;
      try {
        await novelApi.search(
          term,
          page,
          (value, preview) => {
            if (
              active.current &&
              searchController.current === controller &&
              !controller.signal.aborted
            ) {
              latest = value;
              if (preview) {
                cached = undefined;
                setShowingCached(true);
                setResult(preview);
                return;
              }
              // 仅有网页缓存时，新结果到达或缓存来源已被重新核实时，整体切回实时数据，避免跨批次合并。
              if (
                cached &&
                !value.results.length &&
                value.completedSources < value.totalSources &&
                !value.skippedSources?.some((source) => cachedIds.has(source.sourceKey)) &&
                !value.sources.some((source) => cachedIds.has(source.sourceId))
              ) {
                setShowingCached(true);
                setResult({
                  ...value,
                  results: cached.results,
                  sources: [...cached.sources, ...value.sources],
                });
              } else {
                setShowingCached(false);
                setResult(value);
              }
            }
          },
          controller.signal,
          includeIsolated,
        );
        if (latest && !latest.cancelled && !controller.signal.aborted)
          cache.set(
            key,
            latest.results.length
              ? {
                  ...latest,
                  completedSources: 0,
                  elapsedMs: 0,
                  skippedSources: [],
                  sources: latest.sources.filter((source) => source.books.length),
                }
              : undefined,
          );
      } catch (error) {
        if (active.current && !controller.signal.aborted)
          setSearchError(error instanceof Error ? error.message : String(error));
      } finally {
        if (active.current && searchController.current === controller) setSearching(false);
      }
    },
    [cache, closeCatalog, includeIsolated],
  );
  const search = () => runSearch(1, keyword);
  useEffect(() => {
    if (!origin && !downloading && returnFocus.current) {
      returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [origin, downloading]);
  const select = useCallback(
    (value: NovelOrigin, refresh = false) => {
      if (creating.current) return;
      selection.current++;
      setDownloadError(undefined);
      const source = state.sources.find((source) => source.id === value.sourceId);
      const enabled =
        source && state.subscriptions.some((group) => group.id === source.groupId && group.enabled);
      recordSourceInterest(
        "novel",
        value.sourceId,
        "details",
        `${interestSession.current}:${value.bookUrl}`,
      );
      void load(value, enabled ? source : undefined, refresh);
    },
    [load, state.sources, state.subscriptions],
  );
  const openBook = useCallback(
    (book: NovelSearch["results"][number]) => {
      returnFocus.current = document.activeElement as HTMLElement;
      const first =
        book.origins.find((value) =>
          state.sources.some((source) => source.id === value.sourceId && source.downloadSupported),
        ) ?? book.origins[0];
      if (first) select(first);
    },
    [select, state.sources],
  );
  const changePage = useCallback(
    (page: number) => {
      if (result) void runSearch(page, result.keyword);
    },
    [result, runSearch],
  );
  const download = async (
    all: boolean,
    start: number,
    limit: number,
    destination?: "public" | "personal",
  ) => {
    if (creating.current || !origin || !catalog?.tocComplete) return;
    const selected = selection.current;
    creating.current = true;
    setDownloading(true);
    setDownloadError(undefined);
    let created = false;
    try {
      const task = await novelApi.download(origin, all, start, limit, destination);
      if (task?.id)
        rememberInterestDownload(
          "novel",
          origin.sourceId,
          task.id,
          `${interestSession.current}:${origin.bookUrl}`,
        );
      created = true;
      await onDownloadCreated();
      // 请求提交后允许关闭弹窗；后台任务仍保留，但迟到结果不能把用户带离当前页面。
      if (active.current && selection.current === selected) {
        closeCatalog();
        onNavigate("downloads");
      }
    } catch (error) {
      if (active.current)
        setDownloadError(
          `《${origin.name}》${created ? "任务已创建，但刷新任务列表失败，可前往下载任务查看：" : "创建下载失败："}${error instanceof Error ? error.message : String(error)}`,
        );
    } finally {
      creating.current = false;
      if (active.current) setDownloading(false);
    }
  };
  const selectedOrigins = origin
    ? (result?.results.find((book) =>
        book.origins.some(
          (value) => value.sourceId === origin.sourceId && value.bookUrl === origin.bookUrl,
        ),
      )?.origins ?? [origin])
    : [];
  return (
    <section className="novel-workspace">
      {downloadError && !origin && (
        <div className="alert novel-status" role="alert">
          <p>{downloadError}</p>
          <button className="secondary-button" onClick={() => onNavigate("downloads")}>
            查看下载任务
          </button>
        </div>
      )}
      {sourceError && !origin && (
        <p className="alert novel-status" role="alert">
          {sourceError}
        </p>
      )}
      {sourceBusy && !origin && (
        <div className="novel-status">
          <LoadingStatus label="正在处理小说操作…" />
        </div>
      )}
      <section className="search-hero">
        <SearchControls
          kind="小说"
          includeIsolated={includeIsolated}
          onIncludeIsolatedChange={setIncludeIsolated}
          cancelLabel="取消搜索"
          busy={sourceBusy || downloading || searching}
          searching={searching}
          sourceKey=""
          sources={searchSources}
          keyword={keyword}
          searchHistory={searchHistory}
          onRemoveSearchHistory={(term) =>
            setSearchHistory((current) => current.filter((item) => item !== term))
          }
          onClearSearchHistory={() => setSearchHistory([])}
          searchMode="aggregate"
          aggregateSourceKeys={aggregateIds}
          onKeywordChange={setKeyword}
          onSearch={() => void search()}
          onCancelSearch={() => {
            searchController.current?.abort();
            setResult((value) => (value ? { ...value, cancelled: true } : value));
            setSearching(false);
            setSearchError("搜索已取消");
          }}
        />
        {!available.length && (
          <p className="muted">
            暂无可搜索的书源，请在小说源中导入并启用支持搜索和下载的书源。
            <button className="quiet-button" onClick={() => onNavigate("novel-sources")}>
              管理小说源
            </button>
          </p>
        )}
      </section>
      {showingCached && (
        <p className="muted" role="status">
          {searching ? "已显示近期结果，正在刷新…" : "包含上次搜索的结果"}
        </p>
      )}
      <NovelSearchResults
        result={result}
        searching={searching}
        busy={downloading}
        error={searchError}
        onOpen={openBook}
        onPage={changePage}
      />
      {origin && (
        <NovelDetailsDialog
          origin={origin}
          book={result?.sources
            .find((source) => source.sourceId === origin.sourceId)
            ?.books.find((book) => book.bookUrl === origin.bookUrl)}
          origins={selectedOrigins}
          sources={state.sources}
          catalog={catalog}
          error={catalogError}
          loading={loading}
          downloading={downloading}
          downloadError={downloadError}
          onRefresh={() => select(origin, true)}
          onSelect={select}
          onClose={closeCatalog}
          onDownload={download}
        />
      )}
    </section>
  );
}
