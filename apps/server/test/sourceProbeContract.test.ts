import { createServer } from "node:http";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { SourceSpeedService } from "../src/services/sourceSpeed.js";
import { buildApp } from "../src/app.js";
import { readConfig } from "../src/config/config.js";

it("漫画 Worker 与小说宿主通过真实 HTTP 解析 Retry-After，人工重试不能提前请求", async () => {
  let limited = false;
  let calls = 0;
  const sockets = new Set();
  const upstream = createServer((_request, response) => {
    sockets.add(_request.socket);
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
    const settings = "/api/v1/settings/source-speed";
    expect((await app.inject(settings)).json()).toMatchObject({ enabled: false, used: 0 });
    await app.inject({ method: "PUT", url: settings, payload: { enabled: true } });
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
    await context.sourceSpeed.tick();
    expect((await app.inject(settings)).json()).toMatchObject({ enabled: true, used: 1 });
    expect(calls).toBe(1);
    // 模拟同一存储下重启后进入夜间窗口，漫画源仍缺样本。
    let downloading = true;
    const now = new Date(2026, 10, 1, 3);
    const restarted = new SourceSpeedService(
      context.storage,
      context.sources,
      context.search,
      context.novelSources,
      context.quality,
      () => downloading,
      () => {},
      () => now.getTime(),
    );
    try {
      restarted.start();
      expect(restarted.settings().enabled).toBe(true);
      await restarted.tick();
      expect(calls).toBe(1);
      downloading = false;
      context.storage.setSetting("source-speed-budget", {
        day: now.toISOString().slice(0, 10),
        tested: Array.from({ length: 20 }, (_, i) => String(i)),
      });
      await restarted.tick();
      expect(calls).toBe(1);
      now.setDate(now.getDate() + 1);
      await restarted.tick();
      expect(calls).toBe(2);
      expect(restarted.settings().used).toBe(1);
    } finally {
      restarted.close();
    }
    await app.inject({ method: "PUT", url: settings, payload: { enabled: false } });
    async function speed(kind: string, id: string) {
      const response = await app.inject({
        method: "POST",
        url: "/api/v1/sources/speed",
        payload: { kind, sourceKeys: [id, id, "missing"], keyword: "test" },
      });
      expect(response.statusCode).toBe(200);
      const events = response.body
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
      expect(events[0]).toEqual({ type: "start", total: 2 });
      expect(events.at(-1)).toEqual({ type: "complete" });
      expect(events).toContainEqual(
        expect.objectContaining({ sourceKey: "missing", status: "skipped" }),
      );
      return events.find((event) => event.type === "result" && event.sourceKey === id);
    }
    expect(await speed("novel", key)).toMatchObject({ status: "hit", count: 1 });
    expect(await speed("comic", "probe")).toMatchObject({ status: "empty", count: 0 });
    expect(sockets.size).toBe(2);
    const cancel = new AbortController();
    await expect(
      context.sourceSpeed.run("comic", ["probe"], "cancel", cancel.signal, async (event) => {
        if (event.type === "running") cancel.abort();
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(calls).toBe(4);
    expect(
      context.quality.snapshot("comic", "probe").operations.find((op) => op.operation === "search"),
    ).toMatchObject({ successCount: 2, failureCount: 0, nonemptyCount: 0, titleSampleCount: 0 });
    expect((await app.inject("/api/v1/search/probe?keyword=test")).statusCode).toBe(200);
    expect((await context.novelSources.search("契 约", 1)).results).toHaveLength(1);
    expect(
      context.quality.snapshot("novel", key).operations.find((op) => op.operation === "search"),
    ).toMatchObject({ titleSampleCount: 3, titleMatchCount: 1 });
    async function stream(page = 1) {
      const response = await app.inject({
        method: "POST",
        url: "/api/v1/novels/search",
        payload: { keyword: "契约测试", page, sourceIds: [key] },
      });
      expect(response.statusCode).toBe(200);
      return response.body
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
    }
    expect((await stream())[0].cachedSources).toBeUndefined();
    const warm = await stream();
    expect(warm[0].cachedSources[0].sourceId).toBe(key);
    expect(warm[1].source.books).toHaveLength(1);
    expect(context.quality.snapshot("novel", key).operations[0]).toMatchObject({
      exactTitleCount: 2,
      exactTitleSampleCount: 5,
    });
    expect((await stream(2))[0].cachedSources).toBeUndefined();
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
    expect((await stream())[0].cachedSources).toBeUndefined();
    expect((await app.inject("/api/v1/search/probe?keyword=test&intent=manual")).statusCode).toBe(
      409,
    );
    expect(
      (await context.novelSources.search("test", 1, [key], undefined, undefined, true)).sources[0],
    ).toMatchObject({ status: "skipped", skipReason: "isolated" });
    expect(await speed("comic", "probe")).toMatchObject({ status: "skipped" });
    expect(await speed("novel", key)).toMatchObject({ status: "skipped" });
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
