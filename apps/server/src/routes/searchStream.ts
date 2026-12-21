import type { FastifyReply } from "fastify";
import type { components } from "@mansou/contracts";
import { once } from "node:events";
import { withCancellation } from "./cancellation.js";

type SearchEvent = components["schemas"][
  | "NovelSearchEvent"
  | "ComicSearchEvent"
  | "SourceSpeedEvent"];

export function searchStream(
  reply: FastifyReply,
  work: (signal: AbortSignal, send: (event: SearchEvent) => Promise<void>) => Promise<void>,
) {
  return withCancellation(reply, async (signal) => {
    let started = false;
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    const send = async (event: SearchEvent) => {
      if (signal.aborted) return;
      if (!started) {
        started = true;
        reply.hijack();
        reply.raw.writeHead(200, {
          "content-type": "application/x-ndjson; charset=utf-8",
          "cache-control": "no-store",
          "x-accel-buffering": "no",
        });
        heartbeat = setInterval(() => {
          if (!signal.aborted && !reply.raw.writableNeedDrain) reply.raw.write("\n");
        }, 15000);
      }
      // 慢客户端暂停后续调度，避免把全部搜索结果堆积在响应缓冲区。
      if (!reply.raw.write(`${JSON.stringify(event)}\n`))
        await once(reply.raw, "drain", { signal });
    };
    try {
      await work(signal, send);
    } catch (error) {
      if (!started) throw error;
      if (!signal.aborted) {
        reply.log.error("Search stream failed");
        await send({ type: "error", message: "搜索中断，请重试；已返回结果仍可查看" });
      }
    } finally {
      clearInterval(heartbeat);
      if (started) reply.raw.end();
    }
  });
}
