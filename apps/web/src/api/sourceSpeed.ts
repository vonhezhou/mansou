import type { components } from "@mansou/contracts";
import { apiResponse } from "./client.js";
import { readSearchStream } from "./searchStream.js";

type Event = components["schemas"]["SourceSpeedEvent"];
export type Measurement = Extract<Event, { type: "result" }>;

export async function measureSources(
  kind: "comic" | "novel",
  sourceKeys: string[],
  keyword: string,
  signal: AbortSignal,
  receive: (event: Extract<Event, { type: "running" | "result" }>) => void,
) {
  const response = await apiResponse("/sources/speed", {
    method: "POST",
    body: JSON.stringify({ kind, sourceKeys, keyword }),
    signal,
  });
  const pending = new Set(sourceKeys);
  const running = new Set<string>();
  let started = false,
    complete = false;
  await readSearchStream(response, signal, (line) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as Event;
    if (complete) throw new Error("测速结束后收到额外数据");
    if (event.type === "error") throw new Error(event.message);
    if (event.type === "start" && !started && event.total === pending.size) {
      started = true;
      return;
    }
    if (!started) throw new Error("测速计划与请求不符");
    if (event.type === "complete" && !pending.size) {
      complete = true;
      return;
    }
    if (event.type === "running" && pending.has(event.sourceKey) && !running.has(event.sourceKey))
      running.add(event.sourceKey);
    else if (event.type !== "result" || !pending.delete(event.sourceKey))
      throw new Error("测速结果缺失、重复或来源不符");
    receive(event);
  });
  if (!complete) throw new Error("测速连接中断，已保留返回的结果");
}
