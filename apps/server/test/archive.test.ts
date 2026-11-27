import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, symlink } from "node:fs/promises";
import os from "node:os";
import { createReadStream, type ReadStream } from "node:fs";
import { Readable } from "node:stream";
import path from "node:path";
import { zipEntries } from "../../../scripts/lib/read-zip.mjs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createStorage, type DownloadTask } from "@mansou/storage";
import * as archive from "../src/services/downloads/archive.js";
import { DownloadService } from "../src/services/downloads/downloadService.js";
import { DownloadRepository } from "../src/services/downloads/downloadRepository.js";
import type { DownloadRunner } from "../src/services/downloads/downloadRunner.js";

vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return { ...actual, createReadStream: vi.fn(actual.createReadStream) };
});

let directory: string;
let storage: ReturnType<typeof createStorage>;
let repository: DownloadRepository;
let service: DownloadService;
let images: string;
beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "mansou-archive-"));
  images = path.join(directory, "images");
  await mkdir(path.join(images, "chapter"), { recursive: true });
  storage = createStorage(directory);
  repository = new DownloadRepository(storage);
  // 本组只导出已完成任务，不启动下载执行器。
  service = new DownloadService(repository, {} as DownloadRunner, 1, vi.fn());
  await service.init();
});
afterEach(async () => {
  await service.close();
  storage.close();
  await rm(directory, { recursive: true, force: true });
  vi.restoreAllMocks();
});
function saveTask(id: string, outputDir = images, version = "2026-10-29T00:00:00.000Z") {
  const task: DownloadTask = {
    id,
    episodeId: "chapter",
    sourceKey: "mock",
    comicId: id,
    status: "completed",
    phase: "completed",
    total: 1,
    completed: 1,
    createdAt: version,
    updatedAt: version,
    logs: [],
    outputDir,
  };
  repository.save(task);
  repository.savePlan(id, {
    title: id,
    all: true,
    outputDir,
    episodes: [{ id: "chapter", directory: path.join(outputDir, "chapter"), images: ["page"] }],
  });
  repository.saveItem({
    taskId: id,
    imageKey: "page",
    filePath: path.join(outputDir, "chapter", "0001.jpg"),
    status: "completed",
  });
  return task;
}

it("stores compressed image bytes without recompressing and preserves nested archive contents", async () => {
  await writeFile(
    path.join(images, "chapter", "0001.jpg"),
    Buffer.from([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]),
  );
  await writeFile(path.join(images, "notes.txt"), "notes ".repeat(100));
  await writeFile(path.join(images, "metadata.json"), "private metadata");
  await writeFile(path.join(images, "old.cbz"), "old archive");
  await writeFile(
    path.join(images, "chapter.cbz.00000000-0000-0000-0000-000000000000.tmp"),
    "partial archive",
  );
  const output = path.join(directory, "book.cbz");
  await archive.zipDirectory(images, output);
  const entries = zipEntries(await readFile(output));
  expect(entries.map((entry) => entry.name)).toEqual(["chapter/0001.jpg", "notes.txt"]);
  expect(entries[0].method).toBe(0);
  expect(entries[0].data).toEqual(Buffer.from([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]));
  expect(entries[1].method).toBe(8);
  expect(entries[1].data.toString()).toBe("notes ".repeat(100));
});

it("preserves filename ordering and follows file and directory symlinks", async () => {
  await writeFile(path.join(images, "chapter", "0001.jpg"), "nested image");
  await writeFile(path.join(images, "z.jpg"), "last image");
  await writeFile(path.join(images, "Upper.jpg"), "uppercase image");
  await symlink("chapter/0001.jpg", path.join(images, "a.jpg"));
  await symlink("chapter", path.join(images, "b"));
  const output = path.join(directory, "links.cbz");
  await archive.zipDirectory(images, output);
  const entries = zipEntries(await readFile(output));
  expect(entries.map((entry) => entry.name)).toEqual([
    "Upper.jpg",
    "a.jpg",
    "b/0001.jpg",
    "chapter/0001.jpg",
    "z.jpg",
  ]);
  expect(entries.map((entry) => entry.data.toString())).toEqual([
    "uppercase image",
    "nested image",
    "nested image",
    "nested image",
    "last image",
  ]);
});

it("rejects broken symlinks before opening an output file", async () => {
  await symlink("missing.jpg", path.join(images, "broken.jpg"));
  const output = path.join(directory, "broken.cbz");
  await expect(archive.zipDirectory(images, output)).rejects.toMatchObject({ code: "ENOENT" });
  await expect(readFile(output)).rejects.toMatchObject({ code: "ENOENT" });
});

async function ready(id: string) {
  await vi.waitFor(() => expect(service.find(id)?.artifacts?.[0]?.status).toBe("ready"));
  return (await service.openCbz(id))!;
}

it("清单文件在 ZIP 读取前缺失时拒绝打包，错误不会成为未处理异常", async () => {
  const output = path.join(directory, "missing.cbz");
  await expect(
    archive.zipDirectory(images, output, [
      { full: path.join(images, "missing.jpg"), relative: "00001/000001.jpg" },
    ]),
  ).rejects.toMatchObject({ code: "ENOENT" });
});

it("异步准备去重，GET 不启动打包，成品丢失后可以重新准备", async () => {
  await writeFile(path.join(images, "chapter", "0001.jpg"), "first image");
  const task = saveTask("all");
  await expect(service.openCbz(task.id)).rejects.toMatchObject({ code: "DOWNLOAD_NOT_COMPLETED" });
  const [first, second] = await Promise.all([
    service.exportCbz(task.id),
    service.exportCbz(task.id),
  ]);
  expect(first?.artifacts?.[0].status).toBe("pending");
  expect(second?.artifacts?.[0].status).toBe("pending");
  const opened = await ready(task.id);
  expect(service.find(task.id)?.artifacts?.[0].size).toBeGreaterThan(0);
  expect(service.find(task.id)).not.toHaveProperty("plan");
  const chunks: Buffer[] = [];
  for await (const chunk of opened.stream) chunks.push(Buffer.from(chunk));
  expect(zipEntries(Buffer.concat(chunks)).map((entry) => entry.name)).toEqual([
    "00001/000001.jpg",
  ]);
  expect(zipEntries(Buffer.concat(chunks))[0].data.toString()).toBe("first image");
  expect((await service.exportCbz(task.id))?.artifacts?.[0].status).toBe("ready");
  await rm(opened.path);
  await expect(service.openCbz(task.id)).rejects.toMatchObject({ code: "DOWNLOAD_NOT_COMPLETED" });
  await service.exportCbz(task.id);
  (await ready(task.id)).stream.destroy();
});

it("缺图导致打包失败而不改变下载完成状态，补齐后可重试且排除残留文件", async () => {
  saveTask("all");
  await service.exportCbz("all");
  await vi.waitFor(() => expect(service.find("all")?.artifacts?.[0].status).toBe("failed"));
  expect(service.find("all")?.status).toBe("completed");
  expect(service.find("all")?.artifacts?.[0].error).toContain("图片缺失");
  expect((await readdir(directory)).some((file) => file.endsWith(".tmp"))).toBe(false);
  await writeFile(path.join(images, "chapter", "0001.jpg"), "repaired image");
  await writeFile(path.join(images, "chapter", "0002.jpg"), "stale image");
  await service.exportCbz("all");
  const result = await ready("all");
  result.stream.destroy();
  const entries = zipEntries(await readFile(result.path));
  expect(entries).toHaveLength(1);
  expect(entries[0].data.toString()).toBe("repaired image");
});

it("准备意图持久化，重启恢复 preparing，已就绪成品可直接取走", async () => {
  await writeFile(path.join(images, "chapter", "0001.jpg"), "image");
  const task = saveTask("all");
  await service.close();
  repository.save({
    ...task,
    archive: {
      format: "cbz",
      status: "preparing",
      name: "book.cbz",
      url: "/api/v1/downloads/all/cbz",
    },
  });
  service = new DownloadService(repository, {} as DownloadRunner, 1, vi.fn());
  await service.init();
  (await ready(task.id)).stream.destroy();
  await service.close();
  service = new DownloadService(repository, {} as DownloadRunner, 1, vi.fn());
  await service.init();
  expect((await service.exportCbz(task.id))?.artifacts?.[0].status).toBe("ready");
  (await service.openCbz(task.id))!.stream.destroy();
});

it("排队打包可取消和删除，调度器不会发布迟到成品", async () => {
  await writeFile(path.join(images, "chapter", "0001.jpg"), "image");
  const task = saveTask("all");
  await service.close();
  service = new DownloadService(repository, {} as DownloadRunner, 1, vi.fn());
  await service.exportCbz(task.id);
  service.cancel(task.id);
  await service.init();
  expect(service.find(task.id)?.artifacts?.[0]).toMatchObject({
    status: "failed",
    error: expect.stringContaining("取消"),
  });
  await service.exportCbz(task.id);
  await service.delete(task.id, true);
  expect(service.find(task.id)).toBeNull();
  expect(
    (await readdir(directory)).some((file) => file.endsWith(".cbz") || file.endsWith(".tmp")),
  ).toBe(false);
});

it("按任务目录顺序重命名归档条目，不按章节标题或落盘名称排序", async () => {
  const task = saveTask("ordered");
  const names = ["第2话", "第10话", "第1话"];
  const episodes = [];
  for (const [index, name] of names.entries()) {
    const file = path.join(images, `${name}.jpg`);
    await writeFile(file, `page-${index}`);
    repository.saveItem({ taskId: task.id, imageKey: name, filePath: file, status: "completed" });
    episodes.push({ id: name, directory: images, images: [name] });
  }
  repository.savePlan(task.id, { title: "ordered", all: true, outputDir: images, episodes });
  await service.exportCbz(task.id);
  const result = await ready(task.id);
  result.stream.destroy();
  const entries = zipEntries(await readFile(result.path));
  expect(entries.map((entry) => entry.name)).toEqual([
    "00001/000001.jpg",
    "00002/000001.jpg",
    "00003/000001.jpg",
  ]);
  expect(entries.map((entry) => entry.data.toString())).toEqual(["page-0", "page-1", "page-2"]);
});

it("同一时间戳重试图片也使旧归档失效，重复准备使用修复后的字节", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-29T00:00:00.000Z"));
  try {
    const image = path.join(images, "chapter", "0001.jpg");
    await writeFile(image, "old image");
    const task = saveTask("all");
    await service.close();
    const { DownloadRunner } = await import("../src/services/downloads/downloadRunner.js");
    const runner = new DownloadRunner(
      { get: () => ({}) } as any,
      {
        loadBytes: async () => ({
          data: Buffer.from("retried image"),
          contentType: "image/jpeg",
          cached: false,
        }),
      },
      repository,
      { outputDir: directory, concurrency: 1, retries: 1 },
    );
    service = new DownloadService(repository, runner, 1, vi.fn());
    await service.init();
    await service.exportCbz(task.id);
    (await ready(task.id)).stream.destroy();
    const timestamp = service.find(task.id)!.updatedAt;
    await rm(image);
    // waitFor 在假时钟下推进时间，先固定为归档发布时刻，验证同毫秒失效。
    vi.setSystemTime(new Date(timestamp));
    await service.retryImage(task.id, "page");
    expect(service.find(task.id)!.updatedAt).toBe(timestamp);
    expect(service.find(task.id)?.artifacts?.[0].status).toBe("failed");
    await service.exportCbz(task.id);
    const result = await ready(task.id);
    result.stream.destroy();
    expect(zipEntries(await readFile(result.path))[0].data.toString()).toBe("retried image");
  } finally {
    vi.useRealTimers();
  }
});

it.each([true, false])(
  "共享图片的重试仍在途时不发布归档，重试任务已有目录：%s",
  async (hasDirectory) => {
    await writeFile(path.join(images, "chapter", "0001.jpg"), "old image");
    const task = saveTask("all");
    const writer = saveTask("writer");
    if (!hasDirectory) repository.save({ ...writer, outputDir: undefined });
    await service.close();
    let release!: () => void;
    let entered!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const started = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const { DownloadRunner } = await import("../src/services/downloads/downloadRunner.js");
    const runner = new DownloadRunner(
      { get: () => ({}) } as any,
      {
        loadBytes: async () => {
          entered();
          await held;
          return { data: Buffer.from("new image"), contentType: "image/jpeg", cached: false };
        },
      },
      repository,
      { outputDir: directory, concurrency: 1, retries: 1 },
    );
    service = new DownloadService(repository, runner, 2, vi.fn());
    await service.init();
    await service.exportCbz(task.id);
    (await ready(task.id)).stream.destroy();
    repository.saveItem({ taskId: "writer", imageKey: "page", status: "failed" });
    const retry = service.retryImage("writer", "page");
    try {
      await started;
      expect(service.find(task.id)?.artifacts?.[0].status).toBe("failed");
      await service.exportCbz(task.id);
      await vi.waitFor(() =>
        expect(service.find(task.id)?.artifacts?.[0]).toMatchObject({
          status: "failed",
          error: expect.stringContaining("共享图片"),
        }),
      );
      await expect(service.openCbz(task.id)).rejects.toMatchObject({
        code: "DOWNLOAD_NOT_COMPLETED",
      });
    } finally {
      release();
      await retry;
    }
    await service.exportCbz(task.id);
    const result = await ready(task.id);
    result.stream.destroy();
    expect(zipEntries(await readFile(result.path))[0].data.toString()).toBe("new image");
  },
);

it("重启仅清理本任务的残留临时归档，取消状态不会恢复成排队", async () => {
  await writeFile(path.join(images, "chapter", "0001.jpg"), "image");
  const task = saveTask("all");
  await service.close();
  repository.save({
    ...task,
    archive: {
      format: "cbz",
      status: "failed",
      error: "已取消",
      name: "book.cbz",
      url: "/api/v1/downloads/all/cbz",
    },
  });
  const stale = `${images}.all.cbz.00000000-0000-0000-0000-000000000001.tmp`;
  const other = `${images}.other.cbz.00000000-0000-0000-0000-000000000001.tmp`;
  await writeFile(stale, "partial archive");
  await writeFile(other, "other task archive");
  storage.close();
  storage = createStorage(directory);
  repository = new DownloadRepository(storage);
  service = new DownloadService(repository, {} as DownloadRunner, 1, vi.fn());
  await service.init();
  await expect(readFile(stale)).rejects.toMatchObject({ code: "ENOENT" });
  expect((await readFile(other)).toString()).toBe("other task archive");
  expect(service.find(task.id)?.artifacts?.[0]).toMatchObject({
    status: "failed",
    error: "已取消",
  });
  expect(repository.plan(task.id)?.episodes[0].images).toEqual(["page"]);
});

function holdArchiveReader() {
  let entered!: () => void;
  let destroying!: () => void;
  let finish: (() => void) | undefined;
  let released = false;
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const stopped = new Promise<void>((resolve) => {
    destroying = resolve;
  });
  const reader = new Readable({
    read() {},
    destroy(error, callback) {
      destroying();
      finish = () => callback(error);
      if (released) finish();
    },
  });
  vi.mocked(createReadStream).mockImplementationOnce(() => {
    entered();
    return reader as ReadStream;
  });
  return {
    reader,
    started,
    stopped,
    release() {
      released = true;
      finish?.();
    },
  };
}

it("取消打包后立即重提仍等待旧读取关闭，不发布迟到成品", async () => {
  await writeFile(path.join(images, "chapter", "0001.jpg"), "image");
  const task = saveTask("all");
  const input = holdArchiveReader();
  try {
    await service.exportCbz(task.id);
    await input.started;
    service.cancel(task.id);
    await service.exportCbz(task.id);
    await input.stopped;
    expect(input.reader.closed).toBe(false);
    expect(service.find(task.id)?.artifacts?.[0].status).toBe("pending");
    input.release();
    (await ready(task.id)).stream.destroy();
    expect(input.reader.closed).toBe(true);
    expect((await readdir(directory)).some((name) => name.endsWith(".tmp"))).toBe(false);
  } finally {
    input.release();
  }
});

it("关闭等待打包读取结束再退出，持久化 pending 后重启继续准备", async () => {
  await writeFile(path.join(images, "chapter", "0001.jpg"), "image");
  const task = saveTask("all");
  const input = holdArchiveReader();
  let closed = false;
  let closing: Promise<void> | undefined;
  try {
    await service.exportCbz(task.id);
    await input.started;
    closing = service.close().then(() => {
      closed = true;
    });
    await input.stopped;
    expect(closed).toBe(false);
    expect(service.find(task.id)?.artifacts?.[0].status).toBe("pending");
  } finally {
    input.release();
    await closing;
  }
  expect(input.reader.closed).toBe(true);
  expect((await readdir(directory)).some((name) => name.endsWith(".tmp"))).toBe(false);
  storage.close();
  storage = createStorage(directory);
  repository = new DownloadRepository(storage);
  service = new DownloadService(repository, {} as DownloadRunner, 1, vi.fn());
  await service.init();
  (await ready(task.id)).stream.destroy();
});

it("删除准备中的任务等待读取关闭，期间拒绝重提且不遗留计划或成品", async () => {
  await writeFile(path.join(images, "chapter", "0001.jpg"), "image");
  const task = saveTask("all");
  const input = holdArchiveReader();
  let deleting: ReturnType<DownloadService["delete"]> | undefined;
  try {
    await service.exportCbz(task.id);
    await input.started;
    deleting = service.delete(task.id, true);
    await input.stopped;
    expect(repository.find(task.id)).not.toBeNull();
    await expect(service.exportCbz(task.id)).rejects.toMatchObject({ code: "DOWNLOAD_BUSY" });
    expect(() =>
      service.create({ sourceKey: task.sourceKey, comicId: task.comicId, all: true }),
    ).toThrow("Wait for the previous download to be deleted");
  } finally {
    input.release();
    await deleting;
  }
  expect(service.find(task.id)).toBeNull();
  expect(repository.plan(task.id)).toBeUndefined();
  expect(
    (await readdir(directory)).some((name) => name.endsWith(".cbz") || name.endsWith(".tmp")),
  ).toBe(false);
});
