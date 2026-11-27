import type { SourceRegistry } from "@mansou/core";
import { AppError } from "../errors.js";
import type { SourceQualityService, SearchIntent } from "./sourceQuality.js";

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
    return this.quality.executeSearch("comic", sourceKey, intent, signal, this.timeoutMs, () => {
      return work();
    });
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

  async aggregatedSearch(keyword: string, sourceKeys?: string[], signal?: AbortSignal) {
    const all = this.sources.list();
    const requested = sourceKeys?.length ? sourceKeys : undefined;
    const plan = this.plan(requested);
    const selected = plan.sources.map((source) => source.sourceKey);
    type Item = {
      sourceKey: string;
      sourceName: string;
      result?: Awaited<ReturnType<SearchService["search"]>>;
      error?: string;
      skipped?: boolean;
      cooldownUntil?: string;
      reason?: "isolated" | "recovering" | "busy";
      probe?: boolean;
    };
    const results: Item[] = plan.skipped.map((source) => ({
      ...source,
      skipped: true,
      sourceName: all.find((item) => item.key === source.sourceKey)?.name ?? source.sourceKey,
    }));
    const groups = new Map<string, string[]>();
    for (const source of plan.sources) {
      const group = groups.get(source.groupKey) ?? [];
      group.push(source.sourceKey);
      groups.set(source.groupKey, group);
    }
    const pending = [...groups.values()];
    const worker = async () => {
      while (pending.length && !signal?.aborted) {
        const firstNormal = pending.findIndex(
          (group) =>
            plan.sources.find((source) => source.sourceKey === group[0])?.intent !== "probe",
        );
        const group = pending.splice(Math.max(0, firstNormal), 1)[0];
        const sourceKey = group.shift()!;
        const sourceName = all.find((source) => source.key === sourceKey)?.name ?? sourceKey;
        try {
          results.push({
            sourceKey,
            sourceName,
            probe:
              plan.sources.find((source) => source.sourceKey === sourceKey)?.intent === "probe",
            result: await this.search(
              sourceKey,
              keyword,
              undefined,
              undefined,
              signal,
              plan.sources.find((source) => source.sourceKey === sourceKey)?.intent,
            ),
          });
        } catch (error) {
          if (!signal?.aborted)
            results.push({
              sourceKey,
              sourceName,
              ...(error instanceof AppError &&
              ["SOURCE_ISOLATED", "SOURCE_PROBE_BUSY"].includes(error.code)
                ? {
                    skipped: true,
                    reason:
                      error.code === "SOURCE_PROBE_BUSY"
                        ? ("busy" as const)
                        : ("isolated" as const),
                  }
                : { error: error instanceof Error ? error.message : String(error) }),
            });
        }
        if (group.length) pending.push(group);
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, selected.length) }, worker));
    const order = new Map([...new Set(requested ?? selected)].map((key, index) => [key, index]));
    return results.sort((a, b) => (order.get(a.sourceKey) ?? 0) - (order.get(b.sourceKey) ?? 0));
  }
}
