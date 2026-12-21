import { readSearchStream } from "./searchStream.js";
import { recordSourceInterest, sourcePreferences } from "../lib/sourceInterest.js";
import type { components } from "@mansou/contracts";
import { apiResponse } from "./client.js";

type Search = components["schemas"]["NovelSearch"];
type SearchEvent = components["schemas"]["NovelSearchEvent"];

export async function searchNovels(
  keyword: string,
  page: number,
  onUpdate: (result: Search, preview?: Search) => void,
  signal?: AbortSignal,
  includeIsolated = false,
  sourceIds?: string[],
): Promise<void> {
  const response = await apiResponse("/novels/search", {
    method: "POST",
    body: JSON.stringify({
      keyword,
      page,
      includeIsolated,
      ...(sourceIds ? { sourceIds } : {}),
      preferences: sourcePreferences("novel"),
    }),
    signal,
  });
  const session = Date.now();
  let result: Search | undefined;
  let complete = false;
  const pending = new Map<string, Search["sources"][number]>();
  const groups = new Map<string, Search["results"][number]>();
  const normalize = (value: string) => value.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
  function merge(
    source: Search["sources"][number],
    groups: Map<string, Search["results"][number]>,
  ) {
    for (const book of source.books) {
      // 与引擎保持一致：作者缺失时不跨源合并，仅规范化后的同名同作者聚合。
      const key = book.author
        ? JSON.stringify([normalize(book.name), normalize(book.author)])
        : JSON.stringify([source.sourceId, book.bookUrl]);
      const group = groups.get(key) ?? { name: book.name, author: book.author, origins: [] };
      if (
        !group.origins.some(
          (origin) => origin.sourceId === source.sourceId && origin.bookUrl === book.bookUrl,
        )
      )
        groups.set(key, {
          ...group,
          origins: [
            ...group.origins,
            { ...book, sourceId: source.sourceId, sourceName: source.sourceName },
          ],
        });
    }
  }
  const receive = (line: string) => {
    if (!line.trim()) return;
    if (complete) throw new Error("搜索完成后收到额外数据");
    const event = JSON.parse(line) as SearchEvent;
    if (event.type === "error") throw new Error(event.message);
    if (event.type === "start") {
      if (result) throw new Error("收到重复的搜索开始事件");
      const { cachedSources, ...start } = event;
      result = {
        ...start,
        elapsedMs: 0,
        cancelled: false,
        completedSources: 0,
        results: [],
        sources: [],
      };
      for (const source of cachedSources ?? []) pending.set(source.sourceId, source);
    } else {
      if (!result) throw new Error("搜索响应缺少开始事件");
      if (event.type === "source") {
        const source = event.source;
        if (result.sources.some((row) => row.sourceId === source.sourceId))
          throw new Error("收到重复的书源结果");
        if (source.books.length)
          recordSourceInterest("novel", source.sourceId, "exposure", String(session));
        pending.delete(source.sourceId);
        merge(source, groups);
        result = {
          ...result,
          elapsedMs: event.elapsedMs,
          completedSources: result.completedSources + 1,
          sources: [...result.sources, source],
          results: [...groups.values()],
        };
      } else if (event.type === "complete") {
        if (!event.cancelled && result.completedSources !== result.totalSources)
          throw new Error("搜索提前结束，已返回结果仍可查看，请重试");
        complete = true;
        result = { ...result, elapsedMs: event.elapsedMs, cancelled: event.cancelled };
      } else throw new Error("未知的搜索事件");
    }
    if (pending.size && !complete) {
      // 仅展示层合并未核实的源，实时分组和进度始终独立。
      const preview = new Map(groups);
      for (const source of pending.values()) merge(source, preview);
      onUpdate(result, {
        ...result,
        sources: [...result.sources, ...pending.values()],
        results: [...preview.values()],
      });
    } else onUpdate(result);
  };
  await readSearchStream(response, signal, receive);
  if (!complete) throw new Error("搜索连接中断，已返回结果仍可查看，请重试");
}
