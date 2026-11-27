import { createServer } from "node:http";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { readConfig } from "../src/config/config.js";

it("漫画 Worker 与小说宿主通过真实 HTTP 解析 Retry-After，人工重试不能提前请求", async () => {
  let limited = false;
  let calls = 0;
  const upstream = createServer((_request, response) => {
    calls++;
    response.writeHead(limited ? 429 : 200, {
      "content-type": "text/html; charset=utf-8",
      ...(limited ? { "retry-after": "3600" } : {}),
    });
    response.end(
      limited ? "too many requests" : '<div class="book"><a href="/book">契约测试</a></div>',
    );
  });
  await new Promise<void>((resolve, reject) => {
    upstream.once("error", reject);
    upstream.listen(0, "127.0.0.1", resolve);
  });
  const address = upstream.address() as { port: number };
  const endpoint = `http://127.0.0.1:${address.port}`;
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "mansou-probe-contract-"));
  const { app, context } = await buildApp(undefined, {
    ...readConfig(),
    dataDir,
    proxy: "",
    noProxy: "*",
  });
  try {
    const file = path.join(dataDir, "probe.js");
    await writeFile(
      file,
      `class Probe extends ComicSource {
      key = "probe"; name = "探测契约";
      search = { load: async () => { await Network.get("${endpoint}"); return { comics: [] }; } };
    }`,
    );
    await context.sources.loadScript(file);
    const imported = context.novelSources.import([
      {
        bookSourceName: "探测契约",
        bookSourceUrl: endpoint,
        searchUrl: "/search?q={{key}}",
        ruleSearch: { bookList: ".book", name: "a@text", bookUrl: "a@href" },
        ruleToc: { chapterList: "a", chapterName: "text", chapterUrl: "href" },
        ruleContent: { content: ".content@text" },
      },
    ]);
    const key = imported.sources.find((source) => source.url === endpoint)!.id;
    expect((await app.inject("/api/v1/search/probe?keyword=test")).statusCode).toBe(200);
    expect((await context.novelSources.search("test", 1)).results).toHaveLength(1);
    limited = true;
    expect((await app.inject("/api/v1/search/probe?keyword=test")).statusCode).toBe(500);
    expect((await context.novelSources.search("test", 1)).sources[0].error?.code).toBe(
      "RATE_LIMITED",
    );
    for (const [kind, id] of [
      ["comic", "probe"],
      ["novel", key],
    ] as const) {
      const quality = context.quality.snapshot(kind, id);
      expect(quality.state, JSON.stringify({ kind, id, quality })).toBe("isolated");
      expect(Date.parse(quality.cooldownUntil!) - Date.now()).toBeGreaterThan(3_590_000);
    }
    const before = calls;
    expect((await app.inject("/api/v1/search/probe?keyword=test&intent=manual")).statusCode).toBe(
      409,
    );
    expect(
      (await context.novelSources.search("test", 1, [key], undefined, undefined, true)).sources[0],
    ).toMatchObject({ status: "skipped", skipReason: "isolated" });
    expect(calls).toBe(before);
  } finally {
    await app.close();
    upstream.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      upstream.close((error) => (error ? reject(error) : resolve())),
    );
    await rm(dataDir, { recursive: true, force: true });
  }
});
