import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import Fastify from "fastify";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { SourceRepositoryService } from "../src/repositories/sourceRepository.js";
import { registerSourceRepositoryRoutes } from "../src/routes/sourceRepository.js";
import { createPaths } from "../src/storage/paths.js";
import { AppError } from "../src/errors.js";
import { applicationStatus } from "../src/routes/errors.js";

let directory: string;
const defaults = {
  sourceListUrl: "https://default.example/index.json",
  sourceCdnBaseUrl: "https://default-cdn.example/",
};
const sources = [{ name: "测试源", key: "same", version: "1.0.0", fileName: "test.js" }];
const fetcher = vi.fn<typeof fetch>();
let repository: SourceRepositoryService;
const custom = { name: "自定义订阅", url: "https://custom.example/index.json", cdnBaseUrl: "" };
beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "mansou-subscriptions-"));
  fetcher.mockReset().mockImplementation(async () => Response.json(sources));
  repository = new SourceRepositoryService(defaults, createPaths(directory), fetcher);
});
afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

it("persists stable IDs across edits/restarts and permits the same original source key across subscriptions", async () => {
  await repository.resetRepository();
  const created = await repository.createRepository(custom);
  expect(created.sources.map((source) => source.originalKey)).toEqual(["same", "same"]);
  expect(new Set(created.sources.map((source) => source.key)).size).toBe(2);
  const id = created.subscriptions.find((s) => s.name === custom.name)!.id;
  const edited = await repository.updateRepository(
    { ...custom, name: "改名", url: "https://moved.example/index.json" },
    id,
  );
  expect(edited.subscriptions.find((s) => s.id === id)?.name).toBe("改名");
  const restarted = new SourceRepositoryService(defaults, createPaths(directory), fetcher);
  expect(await restarted.getRepository()).toEqual(edited);
  await expect(
    repository.createRepository({ ...custom, url: "https://moved.example/index.json" }),
  ).rejects.toThrow("该订阅地址已添加");
});

it.each([
  () => Promise.reject(new Error("network failure")),
  async () => new Response("unavailable", { status: 503 }),
  async () => Response.json({ invalid: true }),
  async () => Response.json([{ name: "invalid" }]),
])("preserves saved subscriptions when validation fails", async (failure) => {
  const original = await repository.resetRepository();
  fetcher.mockImplementation(failure);
  await expect(repository.updateRepository(custom, "default")).rejects.toThrow();
  expect(await repository.getRepository()).toEqual(original);
});

it("refreshes independently, keeps failed subscription caches and skips disabled subscriptions", async () => {
  await repository.resetRepository();
  let state = await repository.createRepository(custom);
  const id = state.subscriptions.find((s) => s.id !== "default")!.id;
  fetcher.mockImplementation(async (input) => {
    if (String(input) === custom.url) throw new Error("custom offline");
    return Response.json([{ ...sources[0], version: "2.0.0" }]);
  });
  await repository.refreshRepository();
  state = await repository.getRepository();
  expect(state.sources.find((s) => s.subscriptionId === "default")?.version).toBe("2.0.0");
  expect(state.sources.find((s) => s.subscriptionId === id)?.version).toBe("1.0.0");
  expect(state.subscriptions.find((s) => s.id === id)?.error).toBe("custom offline");
  await repository.updateRepository({ ...custom, enabled: false }, id);
  fetcher.mockClear();
  await repository.refreshRepository();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect((await repository.getRepository()).sources).toHaveLength(1);
});

it("restores only defaults, preserves other IDs and scripts, and does not change state on reset failure", async () => {
  await repository.updateRepository(custom, "default");
  const state = await repository.createRepository({
    ...custom,
    url: "https://another.example/index.json",
  });
  const id = state.subscriptions.find((s) => s.id !== "default")!.id;
  const scripts = createPaths(directory).scripts;
  await mkdir(scripts, { recursive: true });
  await writeFile(path.join(scripts, "installed.js"), "installed script");
  const restored = await repository.resetRepository();
  expect(restored.subscriptions.find((s) => s.id === "default")).toMatchObject({
    url: defaults.sourceListUrl,
    cdnBaseUrl: defaults.sourceCdnBaseUrl,
  });
  expect(restored.subscriptions.some((s) => s.id === id)).toBe(true);
  expect(await readFile(path.join(scripts, "installed.js"), "utf8")).toBe("installed script");
  fetcher.mockRejectedValueOnce(new Error("default offline"));
  await expect(repository.resetRepository()).rejects.toThrow("default offline");
  expect(await repository.getRepository()).toEqual(restored);
});

it("serializes overlapping changes and prevents a refresh from reviving a removed subscription", async () => {
  const state = await repository.createRepository(custom);
  const id = state.subscriptions.find((s) => s.id !== "default")!.id;
  const refreshed = repository.refreshRepository();
  const deleted = repository.deleteRepository(id);
  await Promise.all([refreshed, deleted]);
  expect((await repository.getRepository()).subscriptions.some((s) => s.id === id)).toBe(false);
});

it("routes creation/edit/delete/reset and rejects unsupported URLs before fetching", async () => {
  const app = Fastify();
  app.setErrorHandler((error, _request, reply) =>
    reply.code(error instanceof ZodError ? 400 : 500).send({ message: error.message }),
  );
  await registerSourceRepositoryRoutes(app, { repository });
  try {
    for (const payload of [
      { ...custom, url: "file:///tmp/index.json" },
      { ...custom, cdnBaseUrl: "ftp://example.com" },
      { ...custom, name: "" },
    ])
      expect(
        (await app.inject({ method: "POST", url: "/source-repository", payload })).statusCode,
      ).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
    const added = await app.inject({ method: "POST", url: "/source-repository", payload: custom });
    expect(added.statusCode).toBe(200);
    const id = added.json().subscriptions.find((s: { id: string }) => s.id !== "default").id;
    const edited = await app.inject({
      method: "PUT",
      url: `/source-repository/${id}`,
      payload: { ...custom, name: "新名字" },
    });
    expect(edited.json().subscriptions.find((s: { id: string }) => s.id === id).name).toBe(
      "新名字",
    );
    expect(
      (await app.inject({ method: "DELETE", url: `/source-repository/${id}` })).json()
        .subscriptions,
    ).toHaveLength(1);
    const reset = await app.inject({ method: "POST", url: "/source-repository/reset" });
    expect(reset.json().subscriptions[0].url).toBe(defaults.sourceListUrl);
  } finally {
    await app.close();
  }
});

it("安装下载索引期间移除订阅，后续准备不会恢复订阅或安装旧源", async () => {
  await repository.resetRepository();
  let started!: () => void;
  let release!: () => void;
  const fetching = new Promise<void>((resolve) => {
    started = resolve;
  });
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  fetcher.mockImplementation(async () => {
    started();
    await gate;
    return Response.json(sources);
  });
  const preparation = repository.prepareInstall("default:same");
  const rejected = expect(preparation).rejects.toThrow("订阅已移除或停用");
  await fetching;
  await repository.deleteRepository("default");
  release();
  await rejected;
  expect((await repository.getRepository()).subscriptions).toHaveLength(0);
});

it("指定刷新只获取目标索引，其他订阅与设置保持，重启可读回", async () => {
  await repository.resetRepository();
  const before = await repository.createRepository(custom);
  const id = before.subscriptions.find((s) => s.id !== "default")!.id;
  fetcher.mockClear();
  fetcher.mockResolvedValue(Response.json([{ ...sources[0], version: "2.0.0" }]));
  const result = await repository.refreshSubscription(id);
  expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([custom.url]);
  expect(result.subscriptions.find((s) => s.id === "default")).toEqual(before.subscriptions[0]);
  expect(result.sources.filter((s) => s.subscriptionId === "default")).toEqual(
    before.sources.filter((s) => s.subscriptionId === "default"),
  );
  expect(result.subscriptions.find((s) => s.id === id)).toMatchObject({ ...custom, enabled: true });
  expect(result.sources.find((s) => s.subscriptionId === id)?.version).toBe("2.0.0");
  const restarted = new SourceRepositoryService(defaults, createPaths(directory), fetcher);
  expect(await restarted.getRepository()).toEqual(result);
});

it.each([
  () => Promise.reject(new Error("target offline")),
  async () => new Response("unavailable", { status: 503 }),
  async () => Response.json({ invalid: true }),
])("指定刷新失败保留旧索引和更新时间，重试只获取原目标并清除错误", async (failure) => {
  await repository.resetRepository();
  const before = await repository.createRepository(custom);
  const id = before.subscriptions.find((s) => s.id !== "default")!.id;
  const original = before.subscriptions.find((s) => s.id === id)!;
  fetcher.mockClear();
  fetcher.mockImplementation(failure);
  const failed = await repository.refreshSubscription(id);
  expect(failed.sources).toEqual(before.sources);
  expect(failed.subscriptions.find((s) => s.id === id)).toMatchObject(original);
  expect(failed.subscriptions.find((s) => s.id === id)?.error).toBeTruthy();
  expect(failed.subscriptions.find((s) => s.id === "default")).toEqual(before.subscriptions[0]);
  fetcher.mockResolvedValue(Response.json([{ ...sources[0], version: "2.0.0" }]));
  const retried = await repository.refreshSubscription(id);
  expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([custom.url, custom.url]);
  expect(retried.subscriptions.find((s) => s.id === id)?.error).toBeUndefined();
  expect(retried.sources.find((s) => s.subscriptionId === id)?.version).toBe("2.0.0");
  expect(retried.subscriptions.find((s) => s.id === "default")).toEqual(before.subscriptions[0]);
});

it("缺失、停用和已移除订阅拒绝刷新，不请求网络或改写持久状态", async () => {
  const created = await repository.createRepository({ ...custom, enabled: false });
  const id = created.subscriptions.find((s) => s.id !== "default")!.id;
  fetcher.mockClear();
  const index = createPaths(directory).repositoryIndex;
  let original = await readFile(index, "utf8");
  await expect(repository.refreshSubscription("missing")).rejects.toMatchObject({
    code: "SOURCE_NOT_FOUND",
  });
  await expect(repository.refreshSubscription(id)).rejects.toMatchObject({
    code: "VALIDATION_ERROR",
  });
  expect(await readFile(index, "utf8")).toBe(original);
  await repository.deleteRepository(id);
  original = await readFile(index, "utf8");
  await expect(repository.refreshSubscription(id)).rejects.toMatchObject({
    code: "SOURCE_NOT_FOUND",
  });
  expect(await readFile(index, "utf8")).toBe(original);
  expect(fetcher).not.toHaveBeenCalled();
});

it("指定刷新与删除串行，迟到结果不恢复订阅，删除后的刷新不再请求上游", async () => {
  const state = await repository.createRepository(custom);
  const id = state.subscriptions.find((s) => s.id !== "default")!.id;
  let started!: () => void;
  const pending = new Promise<void>((resolve) => {
    started = resolve;
  });
  let release!: () => void;
  fetcher.mockImplementationOnce(
    () =>
      new Promise<Response>((resolve) => {
        release = () => resolve(Response.json(sources));
        started();
      }),
  );
  const refresh = repository.refreshSubscription(id);
  await pending;
  const deletion = repository.deleteRepository(id);
  release();
  await Promise.all([refresh, deletion]);
  expect((await repository.getRepository()).subscriptions.some((s) => s.id === id)).toBe(false);
  fetcher.mockClear();
  await expect(repository.refreshSubscription(id)).rejects.toMatchObject({
    code: "SOURCE_NOT_FOUND",
  });
  expect(fetcher).not.toHaveBeenCalled();
});

it("真实本机 HTTP 契约：定向成功、上游503保留缓存及缺失404", async () => {
  let unavailable = false;
  const requested: string[] = [];
  const upstream = createServer((request, response) => {
    requested.push(request.url!);
    response.writeHead(unavailable ? 503 : 200, { "content-type": "application/json" });
    response.end(JSON.stringify(sources));
  });
  await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;
  const service = new SourceRepositoryService(
    { sourceListUrl: `${base}/default.json`, sourceCdnBaseUrl: "" },
    createPaths(directory),
    fetch,
  );
  const app = Fastify();
  app.setErrorHandler((error, _request, reply) =>
    reply.code(error instanceof AppError ? applicationStatus(error.code) : 500).send({
      error: {
        code: error instanceof AppError ? error.code : "INTERNAL_ERROR",
        message: error.message,
      },
    }),
  );
  try {
    const saved = await service.createRepository({ ...custom, url: `${base}/target.json` });
    const id = saved.subscriptions.find((s) => s.id !== "default")!.id;
    requested.length = 0;
    await app.register(
      async (api) => registerSourceRepositoryRoutes(api, { repository: service }),
      { prefix: "/api/v1" },
    );
    const endpoint = await app.listen({ port: 0, host: "127.0.0.1" });
    const url = `${endpoint}/api/v1/source-repository/${id}/refresh`;
    const ok = await fetch(url, { method: "POST" });
    expect(ok.status).toBe(200);
    const confirmed = (await ok.json()) as typeof saved;
    expect(confirmed.sources).toEqual(saved.sources);
    unavailable = true;
    const failed = await fetch(url, { method: "POST" });
    expect(failed.status).toBe(200);
    const result = (await failed.json()) as typeof saved;
    expect(result.sources).toEqual(confirmed.sources);
    expect(result.subscriptions.find((s) => s.id === id)).toMatchObject(
      confirmed.subscriptions.find((s) => s.id === id)!,
    );
    expect(result.subscriptions.find((s) => s.id === id)?.error).toContain("503");
    const missing = await fetch(`${endpoint}/api/v1/source-repository/missing/refresh`, {
      method: "POST",
    });
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ error: { code: "SOURCE_NOT_FOUND" } });
    expect(requested).toEqual(["/target.json", "/target.json"]);
  } finally {
    await app.close();
    await new Promise<void>((resolve, reject) =>
      upstream.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
