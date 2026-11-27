import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { afterEach, expect, it, vi } from "vitest";
import { buildApp, initializeApp } from "../src/app.js";
import { readConfig } from "../src/config/config.js";
import { readAuthConfig } from "../src/auth/config.js";
import { installMockSource } from "./helpers/mockSource.js";
import { matchesContract } from "./helpers/contract.js";
import { zipEntries } from "../../../scripts/lib/read-zip.mjs";

const cleanup: Array<() => Promise<unknown>> = [];
afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
});

it("第三方通过真实 HTTP 和 Bearer 完成漫画及章节小说整本闭环", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "mansou-third-party-"));
  cleanup.push(() => rm(directory, { recursive: true, force: true }));
  const upstream = Fastify();
  upstream.get("/search", async () => '<a class="book" href="/book">测试书</a>');
  upstream.get("/book", async () => '<a class="chapter" href="/chapter">第一章</a>');
  upstream.get("/chapter", async () => '<p class="content">真实 HTTP 测试正文</p>');
  const upstreamUrl = await upstream.listen({ host: "127.0.0.1", port: 0 });
  cleanup.push(() => upstream.close());
  const built = await buildApp(
    readAuthConfig({ AUTH_MODE: "required", AUTH_ORIGIN: "https://mansou.test" }),
    readConfig({ MANSOU_DATA_DIR: directory, MANSOU_PROXY: "", MANSOU_NO_PROXY: "*" }),
  );
  cleanup.push(() => built.app.close());
  await installMockSource(built.context);
  await initializeApp(built.context);
  const source = built.context.novelSources
    .import({
      bookSourceName: "契约测试源",
      bookSourceUrl: upstreamUrl,
      searchUrl: "/search?key={{key}}",
      ruleSearch: { bookList: ".book", name: "text", bookUrl: "href" },
      ruleToc: { chapterList: ".chapter", chapterName: "text", chapterUrl: "href" },
      ruleContent: { content: ".content@text" },
    })
    .sources.find((source) => !source.provider)!;
  const { token } = built.context.auth.createToken("contract-test");
  const base = await built.app.listen({ host: "127.0.0.1", port: 0 });
  const call = (url: string, body?: unknown) =>
    fetch(`${base}/api/v1${url}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  expect((await fetch(`${base}/api/v1/downloads`)).status).toBe(401);
  const search = await (await call("/search/mock?keyword=book")).json();
  matchesContract("SearchResult", search);
  const comicId = search.comics[0].id;
  const detail = await (
    await call(`/comics/mock/detail?comicId=${encodeURIComponent(comicId)}`)
  ).json();
  matchesContract("ComicDetails", detail);
  expect(detail.tags).toEqual({ Type: ["mock"], Status: ["offline"] });
  const comic = await (await call("/downloads", { sourceKey: "mock", comicId, all: true })).json();
  matchesContract("DownloadTask", comic);
  await vi.waitFor(async () =>
    expect((await (await call(`/downloads/${comic.id}`)).json()).status).toBe("completed"),
  );
  expect((await call(`/downloads/${comic.id}/cbz`)).status).toBe(409);
  expect((await call(`/downloads/${comic.id}/cbz`, {})).status).toBe(202);
  let completed: any;
  await vi.waitFor(async () => {
    completed = await (await call(`/downloads/${comic.id}`)).json();
    expect(completed.artifacts[0].status).toBe("ready");
  });
  matchesContract("DownloadTask", completed);
  const archive = await call(`/downloads/${comic.id}/cbz`);
  expect(archive.status).toBe(200);
  const bytes = Buffer.from(await archive.arrayBuffer());
  expect(bytes.length).toBe(completed.artifacts[0].size);
  expect(zipEntries(bytes)).toHaveLength(15);
  expect((await call(`/downloads/${comic.id}/cbz`, {})).status).toBe(200);
  const events = (
    await (await call("/novels/search", { keyword: "测试", sourceIds: [source.id] })).text()
  )
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
  for (const event of events) matchesContract("NovelSearchEvent", event);
  expect(events.at(-1).type).toBe("complete");
  const book = events.find((event) => event.type === "source").source.books[0];
  const catalog = await (
    await call("/novels/catalog", { sourceId: source.id, bookUrl: book.bookUrl })
  ).json();
  matchesContract("NovelCatalog", catalog);
  const novel = await (
    await call("/novels/downloads", {
      sourceId: source.id,
      book: { name: book.name, bookUrl: book.bookUrl },
      all: true,
    })
  ).json();
  matchesContract("NovelTask", novel);
  // 目录和正文分别启动真实 Worker，默认 1 秒不足以覆盖启动、HTTP 和导出。
  completed = await vi.waitUntil(
    async () => {
      const response = await call(`/novels/downloads/${novel.id}`);
      expect(response.status).toBe(200);
      const task = await response.json();
      expect(["queued", "running", "completed"], JSON.stringify(task)).toContain(task.status);
      return task.status === "completed" ? task : false;
    },
    { timeout: 2000 },
  );
  matchesContract("NovelTask", completed);
  expect(completed.author).toBe("");
  for (const artifact of completed.artifacts) {
    const response = await fetch(`${base}${artifact.url}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.status).toBe(200);
    expect((await response.arrayBuffer()).byteLength).toBe(artifact.size);
  }
  const missing = await call("/novels/downloads/missing");
  expect(missing.status).toBe(404);
  matchesContract("ApiError", await missing.json());
  expect(
    (await call("/novels/downloads", { sourceId: source.id, book, all: true, start: 50001 }))
      .status,
  ).toBe(400);
});
