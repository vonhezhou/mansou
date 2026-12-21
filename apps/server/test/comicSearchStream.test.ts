import Fastify from "fastify";
import { expect, it } from "vitest";
import type { SourceRegistry } from "@mansou/core";
import { registerSearchRoutes } from "../src/routes/search.js";
import { SearchService } from "../src/services/searchService.js";

it.each(["完成", "断开"])("漫画 HTTP 流在慢源释放前可读，%s 时正确处理排队源", async (mode) => {
  const keys = ["fast", "slow1", "slow2", "slow3", "slow4", "slow5"];
  const started: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const registry = {
    list: () => keys.map((key) => ({ key, name: key, capabilities: { search: true } })),
    get: (key: string) => ({
      search: async () => {
        started.push(key);
        if (key !== "fast") await gate;
        return { comics: [{ id: key, title: key }] };
      },
    }),
  } as unknown as SourceRegistry;
  const app = Fastify({ forceCloseConnections: true });
  let closed!: () => void;
  const disconnected = new Promise<void>((resolve) => {
    closed = resolve;
  });
  app.addHook("onRequest", async (_req, reply) => {
    reply.raw.on("close", closed);
  });
  try {
    await registerSearchRoutes(app, { search: new SearchService(registry) });
    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    const controller = new AbortController();
    const response = await fetch(address + "/search/stream", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sourceKeys: keys, keyword: "测试" }),
      signal: controller.signal,
    });
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    let text = "";
    while (!text.includes('"type":"source"')) {
      const { done, value } = await reader.read();
      expect(done).toBe(false);
      text += value;
    }
    expect(text).toContain('"id":"fast"');
    expect(text).not.toContain('"type":"complete"');
    expect(started).toHaveLength(4);
    if (mode === "断开") {
      controller.abort();
      await disconnected;
      release();
      await new Promise((resolve) => setImmediate(resolve));
      expect(started).toHaveLength(4);
    } else {
      release();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += value;
      }
      expect(started).toEqual(keys);
      expect(
        text
          .trim()
          .split("\n")
          .map((line) => JSON.parse(line).type),
      ).toEqual(["start", ...keys.map(() => "source"), "complete"]);
    }
  } finally {
    release();
    await app.close();
  }
});
