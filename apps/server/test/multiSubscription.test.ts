import { request as httpRequest, type IncomingMessage } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, afterEach, expect, it } from "vitest";
import { createStorage } from "@mansou/storage";
import { PluginManager } from "@mansou/plugin-runtime";
import { readConfig } from "../src/config/config.js";
import { createPaths } from "../src/storage/paths.js";
import { SourceRepositoryService } from "../src/repositories/sourceRepository.js";
import Fastify from "fastify";
import { ZodError } from "zod";
import { registerSourceRoutes } from "../src/routes/sources.js";
import { SourceService } from "../src/services/sourceService.js";

let directory: string;
let storage: ReturnType<typeof createStorage>;
let repository: SourceRepositoryService;
let service: SourceService;
let a: string;
let b: string;
let bSubscription: string;
let badScript: boolean;
let beforeFetch: ((url: URL) => Promise<void>) | undefined;
const versions: Record<string, string> = {};
beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "mansou-multi-subscription-"));
  const config = readConfig({
    MANSOU_DATA_DIR: directory,
    MANSOU_SOURCE_LIST_URL: "https://a.example/index.json",
    MANSOU_PROXY: "",
    MANSOU_NO_PROXY: "*",
    MANSOU_PLUGIN_CALL_TIMEOUT_MS: "5000",
  });
  badScript = false;
  beforeFetch = undefined;
  versions["a.example"] = "1.0.0";
  versions["b.example"] = "1.0.0";
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(String(input));
    await beforeFetch?.(url);
    const version = versions[url.hostname];
    if (url.pathname.endsWith("index.json"))
      return Response.json([{ key: "shared", name: "Shared", version, filename: "shared.js" }]);
    return new Response(`class Shared extends ComicSource {
      key = ${JSON.stringify(badScript && url.hostname === "b.example" ? "wrong-key" : "shared")};
      name = "Shared";
      version = ${JSON.stringify(version)};
      settings = { label: {type:"input", default:"initial"} };
      account = { login: (username, password) => this.saveData("marker", username), logout: () => this.deleteData("marker") };
      search = {load: async keyword => ({comics:[{id:"same",title: keyword === "compute" ? await compute("async () => await Data.load('marker')") : [this.key, this.loadSetting("label"), this.loadData("marker") ?? "guest"].join("/"), cover:"https://example.com/image.png"}],maxPage:1})};
      comic = { loadInfo: () => ({title:"Shared",cover:"",chapters:{one:"One"}}), loadEp: () => ({images:[]}) };
    }`);
  };
  storage = createStorage(directory);
  repository = new SourceRepositoryService(config, createPaths(directory), fetcher);
  service = new SourceService(new PluginManager(config), repository, storage);
  await repository.resetRepository();
  const state = await repository.createRepository({
    name: "Second",
    url: "https://b.example/index.json",
    cdnBaseUrl: "",
  });
  a = state.sources.find((s) => s.subscriptionId === "default")!.key;
  b = state.sources.find((s) => s.subscriptionId !== "default")!.key;
  bSubscription = state.subscriptions.find((s) => s.id !== "default")!.id;
  await service.install(state.sources.find((s) => s.key === a)!.installId);
  await service.install(state.sources.find((s) => s.key === b)!.installId);
});
afterEach(async () => {
  await service?.close();
  storage?.close();
  await rm(directory, { recursive: true, force: true });
});

it("isolates same-key workers, settings, account data and cookies, including after reload", async () => {
  expect(
    service
      .list()
      .map((s) => s.key)
      .sort(),
  ).toEqual([a, b].sort());
  expect(storage.getSource(a)!.script_path).not.toBe(storage.getSource(b)!.script_path);
  await service.updateSourceSettings(a, { label: "First" });
  await service.login(a, { method: "password", username: "alice", password: "a-secret" });
  expect((await service.auth(a)).loggedIn).toBe(true);
  expect((await service.auth(b)).loggedIn).toBe(false);
  expect((await service.get(a).search({ keyword: "x" })).comics[0]).toMatchObject({
    sourceKey: a,
    title: "shared/First/alice",
  });
  expect((await service.get(b).search({ keyword: "x" })).comics[0]).toMatchObject({
    sourceKey: b,
    title: "shared/initial/guest",
  });
  await service.importCookies(a, "https://example.com", ["sid=alice; Path=/"]);
  await service.importCookies(b, "https://example.com", ["sid=bob; Path=/"]);
  await service.login(b, { method: "password", username: "bob", password: "b-secret" });
  const computed = await Promise.all(
    [a, b].map((key) => service.get(key).search({ keyword: "compute" })),
  );
  expect(computed.map((result) => result.comics[0].title)).toEqual(["alice", "bob"]);
  await service.logout(a);
  expect((await service.auth(b)).loggedIn).toBe(true);
  await service.loadInstalled();
  expect((await service.get(a).search({ keyword: "x" })).comics[0].title).toBe(
    "shared/First/guest",
  );
  expect((await service.get(b).search({ keyword: "x" })).comics[0].title).toBe(
    "shared/initial/bob",
  );
  expect((await service.cookies(b)).find((cookie) => cookie.key === "sid")?.value).toBe("bob");
  expect((await service.cookies(a)).some((cookie) => cookie.value === "bob")).toBe(false);
  await service.setEnabled(a, false);
  expect(() => service.get(a)).toThrow();
  expect((await service.auth(b)).loggedIn).toBe(true);
  await service.setEnabled(a, true);
  expect((await service.sourceSettings(a)).values.label).toBe("First");
});

it("binds updates to the originating subscription and keeps installed sources after removing a subscription", async () => {
  versions["a.example"] = "2.0.0";
  versions["b.example"] = "9.0.0";
  await repository.refreshRepository();
  let metadata = await service.metadata();
  expect(metadata.find((s) => s.key === a)?.availableVersion).toBe("2.0.0");
  expect(metadata.find((s) => s.key === b)?.availableVersion).toBe("9.0.0");
  await service.install(a);
  expect(storage.getSource(a)?.version).toBe("2.0.0");
  expect(storage.getSource(b)?.version).toBe("1.0.0");
  await repository.deleteRepository(bSubscription);
  metadata = await service.metadata();
  expect(metadata.find((s) => s.key === b)).toMatchObject({
    subscriptionName: "Second（已移除）",
    availableVersion: undefined,
  });
  expect((await service.get(b).search({ keyword: "x" })).comics[0].sourceKey).toBe(b);
  await expect(service.install(b)).rejects.toThrow("订阅已移除或停用");
  const replacement = await repository.createRepository({
    name: "Replacement",
    url: "https://b.example/index.json",
    cdnBaseUrl: "",
  });
  expect(
    replacement.sources.find((source) => source.subscriptionName === "Replacement")?.key,
  ).not.toBe(b);
  await expect(service.install(b)).rejects.toThrow("订阅已移除或停用");
  const bFile = storage.getSource(b)!.script_path!;
  await service.uninstall(a);
  expect(service.list().map((s) => s.key)).toEqual([b]);
  expect(await readFile(bFile, "utf8")).toContain("class Shared");
});

it("rejects an update with a mismatched script key without replacing either live source", async () => {
  const file = storage.getSource(b)!.script_path!;
  const previous = await readFile(file, "utf8");
  badScript = true;
  await expect(service.install(b)).rejects.toThrow("key");
  expect(await readFile(file, "utf8")).toBe(previous);
  expect(
    service
      .list()
      .map((s) => s.key)
      .sort(),
  ).toEqual([a, b].sort());
  expect((await service.get(b).search({ keyword: "x" })).comics[0].sourceKey).toBe(b);
});

it("漫画收藏在订阅刷新、脚本更新、重载及移除订阅后保留且不影响同名源", async () => {
  await expect(service.setFavorite("missing", true)).rejects.toThrow("漫画源不存在");
  expect(await service.setFavorite(a, true)).toMatchObject({ key: a, favorite: true });
  expect(await service.setEnabled(a, false)).toMatchObject({ favorite: true });
  expect(await service.setEnabled(a, true)).toMatchObject({ favorite: true });
  versions["a.example"] = "2.0.0";
  await repository.refreshRepository();
  await service.install(a);
  await service.loadInstalled();
  await repository.deleteRepository("default");
  const metadata = await service.metadata();
  expect(metadata.find((source) => source.key === a)).toMatchObject({
    favorite: true,
    version: "2.0.0",
  });
  expect(metadata.find((source) => source.key === b)?.favorite).toBe(false);
  expect(await service.setFavorite(a, false)).toMatchObject({ favorite: false });
});

it.each(["index.json", "shared.js"])(
  "慢源 %s 不阻塞其他源，重复安装共享请求且冲突版本被拒绝",
  async (phase) => {
    let release!: () => void;
    let started!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const downloading = new Promise<void>((resolve) => {
      started = resolve;
    });
    beforeFetch = async (url) => {
      if (url.hostname === "a.example" && url.pathname.endsWith(phase)) {
        started();
        await gate;
      }
    };
    const first = service.install(a);
    try {
      await downloading;
      expect(service.install(a)).toBe(first);
      await expect(service.install(`${a}#another.js`)).rejects.toThrow("正在安装");
      await service.install(b);
      expect(storage.getSource(b)?.key).toBe(b);
      // 下载中仍可停用，安装提交不会覆盖人工停用状态。
      await service.setEnabled(a, false);
    } finally {
      release();
      await first;
    }
    expect(storage.getSource(a)?.enabled).toBe(0);
    expect(service.list().some((source) => source.key === a)).toBe(false);
  },
);

it("批量操作逐项返回失败，去重且保留成功源与失败源旧脚本", async () => {
  badScript = true;
  const previous = await readFile(storage.getSource(b)!.script_path!, "utf8");
  const result = await service.batch([a, b, a], "install");
  expect(result.results).toHaveLength(2);
  expect(result.results[0]).toEqual({ source: a, ok: true });
  expect(result.results[1]).toMatchObject({ source: b, ok: false });
  expect(await readFile(storage.getSource(b)!.script_path!, "utf8")).toBe(previous);
  expect((await service.batch([a, b, "missing"], "disable")).results).toEqual([
    { source: a, ok: true },
    { source: b, ok: true },
    { source: "missing", ok: false, error: "漫画源不存在" },
  ]);
  expect(service.list()).toHaveLength(0);
  await service.batch([a, b], "enable");
  expect(service.list()).toHaveLength(2);
  const removed = await service.batch([a, b, "builtin:zlibrary"], "uninstall");
  expect(removed.results.map((item) => item.ok)).toEqual([true, true, false]);
  expect(storage.listSources()).toHaveLength(0);
});

it("批量接口验证请求并返回逐项结果", async () => {
  const app = Fastify();
  app.setErrorHandler((error, _request, reply) =>
    reply.code(error instanceof ZodError ? 400 : 500).send({ message: error.message }),
  );
  await registerSourceRoutes(app, { repository, sources: service });
  try {
    for (const payload of [
      { sources: [], action: "install" },
      { sources: [a], action: "delete" },
      { sources: Array(2001).fill(a), action: "enable" },
    ]) {
      expect(
        (await app.inject({ method: "POST", url: "/sources/batch", payload })).statusCode,
      ).toBe(400);
    }
    const response = await app.inject({
      method: "POST",
      url: "/sources/batch",
      payload: { sources: [a, "missing"], action: "disable" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      results: [
        { source: a, ok: true },
        { source: "missing", ok: false, error: "漫画源不存在" },
      ],
    });
  } finally {
    await app.close();
  }
});

it("下载期间发起同源卸载会在安装后执行，避免源被重新写回", async () => {
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const downloading = new Promise<void>((resolve) => {
    started = resolve;
  });
  beforeFetch = async (url) => {
    if (url.hostname === "a.example" && url.pathname.endsWith("shared.js")) {
      started();
      await gate;
    }
  };
  const installation = service.install(a);
  await downloading;
  const removal = service.uninstall(a);
  release();
  await Promise.all([installation, removal]);
  expect(storage.getSource(a)).toBeNull();
  expect(service.list().some((source) => source.key === a)).toBe(false);
});

it("关闭等待下载结束并拒绝继续提交安装，不重新加载已关闭运行时", async () => {
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const downloading = new Promise<void>((resolve) => {
    started = resolve;
  });
  beforeFetch = async (url) => {
    if (url.hostname === "a.example" && url.pathname.endsWith("shared.js")) {
      started();
      await gate;
    }
  };
  const installation = service.install(a);
  await downloading;
  const failure = expect(installation).rejects.toThrow("closing");
  const closing = service.close();
  release();
  await Promise.all([failure, closing]);
  await expect(service.install(b)).rejects.toThrow("正在关闭");
});

it("真实 HTTP 批量流在慢源结束前交付快源结果，并返回真实阶段和部分失败", async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  beforeFetch = async (url) => {
    if (url.hostname === "b.example" && url.pathname.endsWith("shared.js")) await gate;
  };
  badScript = true;
  const app = Fastify();
  await registerSourceRoutes(app, { repository, sources: service });
  const address = await app.listen({ host: "127.0.0.1", port: 0 });
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    const response = await fetch(`${address}/sources/batch`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/x-ndjson" },
      body: JSON.stringify({ sources: [a, b], action: "install" }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/x-ndjson");
    reader = response.body!.getReader();
    const decoder = new TextDecoder();
    const events: any[] = [];
    let pending = "";
    const next = async () => {
      const chunk = await reader!.read();
      pending += decoder.decode(chunk.value, { stream: !chunk.done });
      let end: number;
      while ((end = pending.indexOf("\n")) >= 0) {
        const line = pending.slice(0, end);
        pending = pending.slice(end + 1);
        if (line.trim()) events.push(JSON.parse(line));
      }
      return chunk.done;
    };
    while (!events.some((event) => event.type === "result" && event.result.source === a))
      expect(await next()).toBe(false);
    expect(events.some((event) => event.type === "complete")).toBe(false);
    expect(
      events
        .filter((event) => event.type === "progress" && event.source === a)
        .map((event) => event.stage),
    ).toEqual(["queued", "index", "downloading", "waiting", "activating"]);
    expect(events.find((event) => event.type === "result").result).toEqual({ source: a, ok: true });
    release();
    while (!(await next())) {
      /* 读取剩余真实 HTTP 事件直到响应结束。 */
    }
    const complete = events.at(-1);
    expect(complete.type).toBe("complete");
    expect(complete.results.map((item: { ok: boolean }) => item.ok)).toEqual([true, false]);
    expect(complete.results[1].error).toContain("key");
  } finally {
    release();
    await reader?.cancel();
    await app.close();
  }
});

it("进度客户端断开不把已经开始的安装回滚或误判失败", async () => {
  let release!: () => void;
  let started!: () => void;
  let closed!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const downloading = new Promise<void>((resolve) => {
    started = resolve;
  });
  const disconnected = new Promise<void>((resolve) => {
    closed = resolve;
  });
  beforeFetch = async (url) => {
    if (url.hostname === "b.example" && url.pathname.endsWith("shared.js")) {
      started();
      await gate;
    }
  };
  const app = Fastify();
  app.addHook("onRequest", async (_request, reply) => {
    reply.raw.once("close", closed);
  });
  await registerSourceRoutes(app, { repository, sources: service });
  const address = await app.listen({ host: "127.0.0.1", port: 0 });
  // 精确断开这次请求，不让 fetch 连接池预先建立的备用连接干扰测试清理。
  const client = httpRequest(`${address}/sources/batch`, {
    method: "POST",
    agent: false,
    headers: { "content-type": "application/json", accept: "application/x-ndjson" },
  });
  try {
    const response = await new Promise<IncomingMessage>((resolve, reject) => {
      client.once("response", resolve);
      client.once("error", reject);
      client.end(JSON.stringify({ sources: [b], action: "install" }));
    });
    response.on("error", () => {
      /* 此测试主动断开响应。 */
    });
    response.resume();
    await downloading;
    const installation = service.install(b);
    client.destroy();
    await disconnected;
    release();
    await installation;
    expect(service.list().some((source) => source.key === b)).toBe(true);
  } finally {
    release();
    client.destroy();
    await app.close();
  }
});
