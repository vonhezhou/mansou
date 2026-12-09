import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { afterEach, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { buildApp, initializeApp } from "../src/app.js";
import { readConfig } from "../src/config/config.js";
import { readAuthConfig } from "../src/auth/config.js";
import { hashPassword } from "../src/auth/password.js";
import { installMockSource } from "./helpers/mockSource.js";

const cleanup: Array<() => Promise<unknown>> = [];
afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
});
async function setup(mode: "required" | "none" = "required") {
  const dir = await mkdtemp(path.join(os.tmpdir(), "mansou-mcp-"));
  cleanup.push(() => rm(dir, { recursive: true, force: true }));
  const built = await buildApp(
    readAuthConfig({ AUTH_MODE: mode, AUTH_ORIGIN: mode === "none" ? "" : "http://mansou.test" }),
    readConfig({ MANSOU_DATA_DIR: dir, MANSOU_PROXY: "", MANSOU_NO_PROXY: "*" }),
  );
  cleanup.push(() => built.app.close());
  await installMockSource(built.context);
  await initializeApp(built.context);
  const { token, entry } = built.context.auth.createToken("mcp-test");
  const base = await built.app.listen({ host: "127.0.0.1", port: 0 });
  const headers = { authorization: `Bearer ${token}` };
  const client = new Client({ name: "mcp-contract-test", version: "1.0.0" });
  cleanup.push(() => client.close());
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers } }),
  );
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    const content = result.content as Array<{ type: string; text: string }>;
    return { isError: result.isError, data: JSON.parse(content[0].text) };
  };
  return { ...built, base, headers, client, call, tokenId: entry.id };
}

it("官方 MCP 客户端通过 HTTP 完成漫画搜索、下载和 CBZ 交付，并保留错误语义", async () => {
  const { client, call, base, headers } = await setup();
  const tools = (await client.listTools()).tools;
  expect(tools.map((tool) => tool.name)).toEqual(
    expect.arrayContaining(["search_comics", "search_novels", "get_download"]),
  );
  expect(tools.some((tool) => /delete|install|login/.test(tool.name))).toBe(false);
  expect(
    tools.find((tool) => tool.name === "create_comic_download")?.annotations?.readOnlyHint,
  ).toBe(false);
  expect((await call("list_sources", { kind: "comic" })).data).toEqual(
    expect.arrayContaining([expect.objectContaining({ key: "mock" })]),
  );
  const aggregate = await call("search_comics", { keyword: "book" });
  expect(JSON.stringify(aggregate.data)).toContain("mock");
  const search = await call("search_comics", { keyword: "book", sourceKey: "mock" });
  const comicId = search.data.comics[0].id;
  expect((await call("get_comic", { sourceKey: "mock", comicId })).data.comicId).toBe(comicId);
  expect(
    (await call("create_comic_download", { sourceKey: "mock", comicId, all: false })).data.error
      .code,
  ).toBe("VALIDATION_ERROR");
  const created = await call("create_comic_download", { sourceKey: "mock", comicId });
  expect(created.isError).not.toBe(true);
  const taskId = created.data.id;
  await vi.waitFor(async () =>
    expect((await call("get_download", { kind: "comic", taskId })).data.status).toBe("completed"),
  );
  expect((await call("prepare_comic_archive", { taskId })).isError).not.toBe(true);
  let artifact: { url: string; size: number };
  await vi.waitFor(async () => {
    const task = (await call("get_download", { kind: "comic", taskId })).data;
    expect(task.artifacts[0].status).toBe("ready");
    artifact = task.artifacts[0];
  });
  const file = await fetch(`${base}${artifact!.url}`, { headers });
  expect(file.status).toBe(200);
  expect((await file.arrayBuffer()).byteLength).toBe(artifact!.size);
  expect((await call("get_download", { kind: "comic", taskId: "missing" })).data.error.code).toBe(
    "DOWNLOAD_NOT_FOUND",
  );
  const invalid = await client.callTool({ name: "search_novels", arguments: { keyword: "" } });
  expect(invalid.isError).toBe(true);
});

it("小说工具复用目录、去重任务及 EPUB/TXT 成品", async () => {
  const upstream = Fastify();
  upstream.get("/search", async () => '<a class="book" href="/book">测试书</a>');
  upstream.get("/book", async () => '<a class="chapter" href="/chapter">第一章</a>');
  upstream.get("/chapter", async () => '<p class="content">MCP 契约正文</p>');
  const upstreamUrl = await upstream.listen({ host: "127.0.0.1", port: 0 });
  cleanup.push(() => upstream.close());
  const { context, call, base, headers } = await setup();
  const source = context.novelSources
    .import({
      bookSourceName: "MCP 测试源",
      bookSourceUrl: upstreamUrl,
      searchUrl: "/search?key={{key}}",
      ruleSearch: { bookList: ".book", name: "text", bookUrl: "href" },
      ruleToc: { chapterList: ".chapter", chapterName: "text", chapterUrl: "href" },
      ruleContent: { content: ".content@text" },
    })
    .sources.find((source) => !source.provider)!;
  expect((await call("list_sources", { kind: "novel" })).data.sources).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: source.id })]),
  );
  const search = await call("search_novels", { keyword: "测试", sourceIds: [source.id] });
  const book = search.data.sources[0].books[0];
  const catalog = await call("get_novel_catalog", { sourceId: source.id, bookUrl: book.bookUrl });
  expect(catalog.data.chapters).toHaveLength(1);
  const args = {
    sourceId: source.id,
    book: { name: book.name, author: book.author, bookUrl: book.bookUrl },
  };
  const created = await call("create_novel_download", args);
  expect(created.isError).not.toBe(true);
  expect((await call("create_novel_download", args)).data.id).toBe(created.data.id);
  const task = await vi.waitUntil(
    async () => {
      const result = await call("get_download", { kind: "novel", taskId: created.data.id });
      expect(result.isError).not.toBe(true);
      expect(["queued", "running", "completed"]).toContain(result.data.status);
      return result.data.status === "completed" ? result.data : false;
    },
    { timeout: 2000 },
  );
  expect(task.artifacts.map((artifact: { format: string }) => artifact.format)).toEqual([
    "epub",
    "txt",
  ]);
  for (const artifact of task.artifacts) {
    const response = await fetch(`${base}${artifact.url}`, { headers });
    expect(response.status).toBe(200);
    expect((await response.arrayBuffer()).byteLength).toBe(artifact.size);
  }
  expect((await call("list_downloads", { kind: "novel", limit: 1 })).data.total).toBe(1);
  expect((await call("get_download", { kind: "novel", taskId: "missing" })).data.error.code).toBe(
    "DOWNLOAD_NOT_FOUND",
  );
  expect(
    (await call("get_novel_catalog", { sourceId: "missing", bookUrl: book.bookUrl })).isError,
  ).toBe(true);
});

it("MCP 每次请求重新鉴权，拒绝 Cookie、恶意 Origin 和已撤销 Token", async () => {
  const { app, context, base, headers, client, tokenId } = await setup();
  expect((await fetch(`${base}/mcp`, { method: "POST" })).status).toBe(401);
  expect((await fetch(`${base}/mcp`, { headers: { authorization: "Bearer wrong" } })).status).toBe(
    401,
  );
  expect(
    (await fetch(`${base}/mcp`, { headers: { ...headers, origin: "https://evil.test" } })).status,
  ).toBe(403);
  expect((await fetch(`${base}/mcp`, { headers })).status).toBe(405);
  expect((await fetch(`${base}/mcp`, { method: "DELETE", headers })).status).toBe(405);
  const malformed = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: {
      ...headers,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ nope: true }),
  });
  expect(malformed.status).toBe(400);
  context.storage.auth.createAdmin("admin", await hashPassword("mcp-test-password"));
  const login = await app.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    headers: { origin: "http://mansou.test" },
    payload: { username: "admin", password: "mcp-test-password" },
  });
  const session = await app.inject({
    method: "POST",
    url: "/mcp",
    headers: {
      cookie: String(login.headers["set-cookie"]).split(";")[0],
      origin: "http://mansou.test",
      "x-csrf-token": login.json().csrfToken,
    },
    payload: {},
  });
  expect(session.statusCode).toBe(403);
  expect(session.json().error.code).toBe("TOKEN_REQUIRED");
  context.auth.deleteToken(tokenId);
  await expect(client.listTools()).rejects.toThrow();
});

it("免登录部署仍拒绝外站浏览器请求", async () => {
  const { base, call } = await setup("none");
  expect((await call("list_downloads", { kind: "comic" })).data.total).toBe(0);
  expect(
    (await fetch(`${base}/mcp`, { method: "POST", headers: { origin: "https://evil.test" } }))
      .status,
  ).toBe(403);
});

it("断开 MCP 搜索连接会取消上游请求且不创建下载任务", async () => {
  let started = false;
  let disconnected = false;
  const upstream = Fastify();
  upstream.get("/search", async (_request, reply) => {
    started = true;
    await new Promise<void>((resolve) => {
      reply.raw.once("close", () => {
        disconnected = true;
        resolve();
      });
    });
    return "";
  });
  const upstreamUrl = await upstream.listen({ host: "127.0.0.1", port: 0 });
  cleanup.push(() => upstream.close());
  const { context, base, headers } = await setup();
  const source = context.novelSources
    .import({
      bookSourceName: "取消测试源",
      bookSourceUrl: upstreamUrl,
      searchUrl: "/search?key={{key}}",
      ruleSearch: { bookList: ".book", name: "text", bookUrl: "href" },
      ruleToc: { chapterList: ".chapter", chapterName: "text", chapterUrl: "href" },
      ruleContent: { content: ".content@text" },
    })
    .sources.find((source) => !source.provider)!;
  const controller = new AbortController();
  // 用未完成的真实 HTTP 响应观察取消，避免 mock 被测的业务服务。
  const pending = fetch(`${base}/mcp`, {
    method: "POST",
    signal: controller.signal,
    headers: {
      ...headers,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 42,
      method: "tools/call",
      params: { name: "search_novels", arguments: { keyword: "测试", sourceIds: [source.id] } },
    }),
  });
  const aborted = expect(pending).rejects.toThrow();
  try {
    await vi.waitFor(() => expect(started).toBe(true));
  } finally {
    controller.abort();
  }
  await aborted;
  await vi.waitFor(() => expect(disconnected).toBe(true));
  expect(context.novelDownloads.all()).toEqual([]);
});
