import { runSearchQueue } from "@mansou/novel-engine";
import { titleMatcher, type components } from "@mansou/contracts";
import { publicPluginErrorMessage } from "../routes/errors.js";
import type { SourceRegistry } from "@mansou/core";
import { AppError } from "../errors.js";
import { searchBoostDelay, type SourceQualityService, type SearchIntent } from "./sourceQuality.js";

export class SearchService {
  constructor(
    private readonly sources: SourceRegistry,
    private readonly quality?: SourceQualityService,
    private readonly timeoutMs = 60_000,
  ) {}

  search(
    sourceKey: string,
    keyword: string,
    pageOrNext?: string,
    options?: string[],
    signal?: AbortSignal,
    intent: SearchIntent = "normal",
  ) {
    const work = () =>
      this.sources
        .get(sourceKey)
        .search({ keyword, page: Number(pageOrNext ?? 1), cursor: pageOrNext, options });
    if (intent === "probe" && pageOrNext && pageOrNext !== "1")
      throw new AppError("VALIDATION_ERROR", "恢复探测仅允许第一页搜索");
    if (!this.quality) return work();
    return this.quality.executeSearch(
      "comic",
      sourceKey,
      intent,
      signal,
      this.timeoutMs,
      work,
      !pageOrNext || pageOrNext === "1" ? keyword : undefined,
    );
  }

  plan(sourceKeys?: string[], includeIsolated = false, preferences: Record<string, number> = {}) {
    const allSources = this.sources.list();
    const selected =
      sourceKeys ??
      allSources.filter((source) => source.capabilities.search).map((source) => source.key);
    const available = new Set(
      allSources.filter((source) => source.capabilities.search).map((source) => source.key),
    );
    const known = new Set(allSources.map((source) => source.key));
    // 显式请求的失效身份保留错误反馈；已知不支持搜索的源不执行。
    const candidates = [...new Set(selected)]
      .filter((key) => available.has(key) || !known.has(key))
      .map((key) => ({ key }));
    const plan = this.quality?.plan("comic", candidates, includeIsolated, preferences) ?? {
      sources: candidates.map((source) => ({ sourceKey: source.key, intent: "normal" as const })),
      skipped: [],
    };
    const all = new Map(allSources.map((source) => [source.key, source]));
    return {
      ...plan,
      sources: plan.sources.map((source) => {
        let groupKey = source.sourceKey;
        try {
          groupKey = new URL(all.get(source.sourceKey)?.url ?? "").hostname;
        } catch {
          /* 未提供站点地址的源按自身身份调度。 */
        }
        return { ...source, groupKey };
      }),
    };
  }

  async aggregatedSearch(
    keyword: string,
    sourceKeys?: string[],
    signal?: AbortSignal,
    stream?: {
      includeIsolated: boolean;
      preferences: Record<string, number>;
      send: (event: components["schemas"]["ComicSearchEvent"]) => Promise<void>;
    },
  ) {
    const requested = sourceKeys?.length ? sourceKeys : undefined;
    const plan = this.plan(requested, stream?.includeIsolated, stream?.preferences);
    const names = new Map(this.sources.list().map((source) => [source.key, source.name]));
    type Item = components["schemas"]["AggregatedSearchItem"];
    const initial = plan.sources.map(({ sourceKey, intent }) => ({
      sourceKey,
      sourceName: names.get(sourceKey) ?? sourceKey,
      probe: intent === "probe",
    }));
    const results: Item[] = plan.skipped.map((source) => ({
      ...source,
      skipped: true,
      sourceName: names.get(source.sourceKey) ?? source.sourceKey,
    }));
    await stream?.send({ type: "start", sources: [...initial, ...results] });
    const match = titleMatcher(keyword);
    await runSearchQueue(
      plan.sources,
      {
        concurrency: 3,
        maxConcurrency: 5,
        boostDelayMs: searchBoostDelay(plan.sources),
        signal,
        sourceGroup: (source) => source.groupKey,
        deferSource: (source) => source.intent === "probe",
      },
      async ({ sourceKey, intent }, index) => {
        const item: Item = { ...initial[index]! };
        try {
          item.result = await this.search(sourceKey, keyword, undefined, undefined, signal, intent);
        } catch (error) {
          if (signal?.aborted) return false;
          if (
            error instanceof AppError &&
            ["SOURCE_ISOLATED", "SOURCE_PROBE_BUSY"].includes(error.code)
          ) {
            item.skipped = true;
            item.reason = error.code === "SOURCE_PROBE_BUSY" ? "busy" : "isolated";
          } else {
            const code = error instanceof Error && "code" in error ? String(error.code) : "";
            item.error = stream
              ? publicPluginErrorMessage(code)
              : error instanceof Error
                ? error.message
                : String(error);
          }
        }
        if (signal?.aborted) return false;
        results.push(item);
        await stream?.send({ type: "source", source: item });
        return item.result?.comics.some((comic) => match(comic.title) === 2) ?? false;
      },
    );
    await stream?.send({ type: "complete" });
    const order = new Map(
      [...new Set(requested ?? initial.map((item) => item.sourceKey))].map((key, index) => [
        key,
        index,
      ]),
    );
    return results.sort((a, b) => (order.get(a.sourceKey) ?? 0) - (order.get(b.sourceKey) ?? 0));
  }
}
