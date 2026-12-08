import type { components } from "@mansou/contracts";
import { apiResponse } from "./client.js";

type Event = components["schemas"]["SourceBatchEvent"];
type Result = components["schemas"]["SourceBatchResult"];
type Action = components["schemas"]["SourceBatchRequest"]["action"];

export async function streamSourceBatch(
  sources: string[],
  action: Action,
  onEvent: (event: Event) => void | Promise<void>,
): Promise<Result> {
  const response = await apiResponse("/sources/batch", {
    method: "POST",
    headers: { accept: "application/x-ndjson" },
    body: JSON.stringify({ sources, action }),
  });
  if (!response.body || !response.headers.get("content-type")?.includes("application/x-ndjson"))
    throw new Error("未收到安装进度，请刷新列表确认结果");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let started = false;
  let result: Result | undefined;
  const expected = new Set(sources);
  const received = new Map<string, Result["results"][number]>();
  const receive = async (line: string) => {
    if (!line.trim()) return;
    if (result) throw new Error("操作完成后收到额外进度");
    const event = JSON.parse(line) as Event;
    if (event.type === "start") {
      if (
        started ||
        new Set(event.sources).size !== expected.size ||
        event.sources.length !== expected.size ||
        event.sources.some((source) => !expected.has(source))
      )
        throw new Error("操作进度与所选源不一致");
      started = true;
    } else {
      if (!started) throw new Error("操作进度缺少开始事件");
      if (event.type === "progress") {
        if (
          !expected.has(event.source) ||
          received.has(event.source) ||
          !["queued", "index", "downloading", "waiting", "activating", "applying"].includes(
            event.stage,
          )
        )
          throw new Error("收到无效的源进度");
      } else if (event.type === "result") {
        if (
          !expected.has(event.result.source) ||
          received.has(event.result.source) ||
          typeof event.result.ok !== "boolean"
        )
          throw new Error("收到无效的源操作结果");
        received.set(event.result.source, event.result);
      } else if (event.type === "complete") {
        if (
          received.size !== expected.size ||
          event.results.length !== expected.size ||
          new Set(event.results.map((item) => item.source)).size !== expected.size ||
          event.results.some(
            (item) =>
              !received.has(item.source) ||
              item.ok !== received.get(item.source)!.ok ||
              item.error !== received.get(item.source)!.error,
          )
        )
          throw new Error("操作提前结束，请刷新列表确认剩余结果");
        result = { results: event.results };
      } else throw new Error("未知的源操作进度");
    }
    await onEvent(event);
  };
  try {
    while (true) {
      const { done, value } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      let newline: number;
      while ((newline = pending.indexOf("\n")) !== -1) {
        await receive(pending.slice(0, newline));
        pending = pending.slice(newline + 1);
      }
      if (done) break;
    }
    if (pending.trim()) await receive(pending);
    if (!result) throw new Error("进度连接中断，未完成源的结果待确认；请刷新列表后重试");
    return result;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
