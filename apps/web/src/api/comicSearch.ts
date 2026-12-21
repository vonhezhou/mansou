import type { components } from "@mansou/contracts";
import { apiResponse } from "./client.js";
import { readSearchStream } from "./searchStream.js";
import { sourcePreferences } from "../lib/sourceInterest.js";

type Event = components["schemas"]["ComicSearchEvent"];
export async function streamComicSearch(
  keyword: string,
  sourceKeys: string[],
  includeIsolated: boolean,
  signal: AbortSignal,
  receive: (event: Extract<Event, { type: "start" | "source" }>) => void,
) {
  const response = await apiResponse("/search/stream", {
    method: "POST",
    signal,
    body: JSON.stringify({
      keyword,
      sourceKeys,
      includeIsolated,
      preferences: sourcePreferences("comic"),
    }),
  });
  const requested = new Set(sourceKeys);
  let pending: Set<string> | undefined;
  let complete = false;
  await readSearchStream(response, signal, (line) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as Event;
    if (complete) throw new Error("搜索完成后收到额外数据");
    if (event.type === "error") throw new Error(event.message);
    if (event.type === "start") {
      if (pending) throw new Error("收到重复的搜索开始事件");
      pending = new Set();
      for (const source of event.sources) {
        if (!requested.delete(source.sourceKey)) throw new Error("搜索计划与所选源不一致");
        if (!source.skipped) pending.add(source.sourceKey);
      }
    } else if (!pending) throw new Error("搜索响应缺少开始事件");
    else if (event.type === "complete") {
      if (pending.size) throw new Error("搜索提前结束，已返回结果仍可查看，请重试");
      complete = true;
      return;
    } else if (event.type !== "source" || !pending.delete(event.source.sourceKey)) {
      throw new Error("收到未知或重复的源结果");
    }
    receive(event);
  });
  if (!complete) throw new Error("搜索连接中断，已返回结果仍可查看，请重试");
}
