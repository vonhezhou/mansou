import { writeEpub } from "./epub.js";
import { NovelEngineExecutor } from "./engineExecutor.js";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { mkdir, open, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import {
  assertDownloadSupported,
  SourceError,
  type BookSource,
  type Catalog,
} from "@mansou/novel-engine";
import type { SourceQualityService } from "../sourceQuality.js";
import type { components } from "@mansou/contracts";
import type { StorageDatabase } from "@mansou/storage";
import { AppError } from "../../errors.js";
import { DownloadScheduler } from "../downloads/downloadScheduler.js";
import { NovelSourceService } from "./sourceService.js";
import { ZlibraryClient, isZlibrary } from "../../sources/zlibrary/client.js";

type Task = components["schemas"]["NovelTask"];
type Input = Omit<components["schemas"]["NovelDownloadRequest"], "destination"> & {
  downloadDir?: string;
  destination?: Task["destination"];
};
type TaskRecord = { task: Task; raw: BookSource };
type Plan = { catalog: Catalog; indexes: number[] };

export class NovelDownloadService {
  private readonly scheduler: DownloadScheduler;
  private readonly deleting = new Set<string>();
  constructor(
    private readonly db: StorageDatabase["novels"],
    private readonly sources: NovelSourceService,
    private readonly engine: NovelEngineExecutor,
    private readonly options: {
      outputDir: string;
      resolveDirectory?: (value?: string, destination?: Task["destination"]) => string;
      classifyDirectory?: (value: string) => Task["destination"];
      concurrency: number;
      retries: number;
      zlibrary?: ZlibraryClient;
    },
    private readonly onError: (error: unknown) => void,
    private readonly quality?: SourceQualityService,
  ) {
    this.scheduler = new DownloadScheduler(
      options.concurrency,
      () =>
        this.all()
          .filter((task) => task.status === "queued" && !this.deleting.has(task.id))
          .map((task) => task.id),
      (id, signal) => this.run(id, signal),
      onError,
    );
  }
  init() {
    for (const task of this.all()) {
      if (task.status === "running")
        this.patch(task.id, {
          status: "queued",
          phase: "等待恢复",
          error: undefined,
          errorCode: undefined,
        });
      // 成品缺失时沿用固定目录与章节缓存重建，不需要重新下载完整正文。
      if (
        task.status === "completed" &&
        (task.fileFormat ? [task.fileFormat] : ["epub", "txt"]).some(
          (format) => !existsSync(path.join(this.directory(task.id), `book.${format}`)),
        )
      )
        this.patch(task.id, { status: "queued", phase: "等待生成导出文件", error: undefined });
    }
    this.scheduler.kick();
  }
  all(): Task[] {
    return this.db.list<TaskRecord>("task").map((row) => this.describe(row.task));
  }
  find(id: string): Task {
    return this.describe(this.record(id).task);
  }
  private describe(task: Task): Task {
    const formats =
      task.fileFormat === "pending" ? [] : task.fileFormat ? [task.fileFormat] : ["epub", "txt"];
    return {
      ...task,
      destination:
        task.destination ??
        this.options.classifyDirectory?.(task.downloadDir ?? this.options.outputDir) ??
        "custom",
      artifacts: formats.map((format) => ({
        format,
        status:
          task.status === "completed"
            ? "ready"
            : ["failed", "cancelled"].includes(task.status)
              ? "failed"
              : "pending",
        error: ["failed", "cancelled"].includes(task.status)
          ? (task.error ?? "任务已取消")
          : undefined,
        name: `${this.exportName(task)}.${format}`,
        url: `/api/v1/novels/downloads/${encodeURIComponent(task.id)}/${task.fileFormat ? "file" : format}`,
        size:
          task.status === "completed"
            ? task.artifacts?.find((file) => file.format === format)?.size
            : undefined,
      })),
    };
  }
  private record(id: string): TaskRecord {
    const record = this.db.get<TaskRecord>("task", id);
    if (!record) throw new AppError("DOWNLOAD_NOT_FOUND", "小说下载任务不存在");
    return record;
  }
  private patch(id: string, patch: Partial<Task>) {
    const row = this.record(id);
    row.task = { ...row.task, ...patch, updatedAt: new Date().toISOString() };
    this.db.save("task", id, row);
    return this.describe(row.task);
  }
  create(input: Input): Task {
    if (this.scheduler.closing) throw new AppError("APP_CLOSING", "服务正在关闭");
    const source = this.sources.source(input.sourceId);
    if (!isZlibrary(source.raw)) assertDownloadSupported(source.raw);
    if (isZlibrary(source.raw) && input.all === false)
      throw new AppError("VALIDATION_ERROR", "Z-Library 支持整本文件下载");
    const downloadDir =
      this.options.resolveDirectory?.(input.downloadDir, input.destination) ??
      input.downloadDir ??
      this.options.outputDir;
    const all = input.all ?? true;
    const start = all ? 1 : (input.start ?? 1),
      limit = all ? 3 : (input.limit ?? 3);
    const duplicate = this.all().find(
      (task) =>
        !this.deleting.has(task.id) &&
        (task.downloadDir ?? this.options.outputDir) === downloadDir &&
        task.sourceId === input.sourceId &&
        task.bookUrl === input.book.bookUrl &&
        task.all === all &&
        task.start === start &&
        task.limit === limit &&
        ["queued", "running", "paused", "completed"].includes(task.status),
    );
    if (duplicate) return duplicate;
    const now = new Date().toISOString();
    const task: Task = {
      id: randomUUID(),
      // 创建时固定目录，修改目的地配置后恢复任务仍使用原路径。
      downloadDir,
      destination: input.destination ?? this.options.classifyDirectory?.(downloadDir) ?? "custom",
      sourceId: input.sourceId,
      sourceName: source.summary.name,
      name: input.book.name,
      author: input.book.author,
      fileFormat: isZlibrary(source.raw) ? "pending" : undefined,
      bookUrl: input.book.bookUrl,
      all,
      start,
      limit,
      status: "queued",
      phase: "排队中",
      total: 0,
      completed: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.db.save("task", task.id, { task, raw: source.raw });
    this.scheduler.kick();
    return this.describe(task);
  }
  async action(id: string, action: "pause" | "resume" | "cancel") {
    if (this.scheduler.closing) throw new AppError("APP_CLOSING", "服务正在关闭");
    if (this.deleting.has(id)) throw new AppError("DOWNLOAD_BUSY", "正在删除任务");
    const task = this.record(id).task;
    if (action === "resume") {
      if (!["paused", "failed"].includes(task.status)) return this.describe(task);
      await this.scheduler.wait(id);
      if (this.deleting.has(id)) throw new AppError("DOWNLOAD_BUSY", "正在删除任务");
      // 等待在途请求结束后重新读取，不能覆盖同时到达的取消操作。
      if (!["paused", "failed"].includes(this.record(id).task.status))
        return this.describe(this.record(id).task);
      const result = this.patch(id, {
        status: "queued",
        phase: "等待恢复",
        error: undefined,
        errorCode: undefined,
      });
      this.scheduler.kick();
      return result;
    }
    if (action === "pause" && !["queued", "running"].includes(task.status))
      return this.describe(task);
    if (action === "cancel" && ["completed", "cancelled"].includes(task.status))
      return this.describe(task);
    this.scheduler.stop(id);
    return this.patch(id, {
      status: action === "pause" ? "paused" : "cancelled",
      phase: action === "pause" ? "已暂停" : "已取消",
      error: undefined,
      errorCode: undefined,
    });
  }
  async delete(id: string) {
    const task = this.record(id).task;
    if (this.deleting.has(id)) throw new AppError("DOWNLOAD_BUSY", "正在删除任务");
    this.deleting.add(id);
    try {
      this.scheduler.stop(id);
      await this.scheduler.wait(id);
      await rm(this.directory(id), { recursive: true, force: true });
      this.db.transaction(() => {
        this.db.delete("task", id);
        this.db.delete("plan", id);
      });
      return this.describe(task);
    } finally {
      this.deleting.delete(id);
    }
  }
  private directory(id: string) {
    return path.join(this.record(id).task.downloadDir ?? this.options.outputDir, id);
  }
  private chapterFile(id: string, index: number) {
    return path.join(this.directory(id), `${index}.txt`);
  }
  private async run(id: string, signal: AbortSignal) {
    const source = this.record(id);
    const version = createHash("sha256").update(JSON.stringify(source.raw)).digest("hex");
    const started = performance.now();
    try {
      signal.throwIfAborted();
      const row = this.record(id);
      const task = row.task;
      if (isZlibrary(row.raw)) {
        const client = this.options.zlibrary;
        if (!client) throw new AppError("SOURCE_NOT_FOUND", "Z-Library 数据源未配置");
        this.patch(id, {
          status: "running",
          phase: "下载整本文件",
          error: undefined,
          errorCode: undefined,
        });
        const book = await client.book(task.bookUrl, signal);
        this.patch(id, { fileFormat: book.format, total: book.size ?? 0, completed: 0 });
        let lastProgress = 0;
        const file = await client.download(
          task.bookUrl,
          this.directory(id),
          signal,
          (received, total) => {
            if (performance.now() - lastProgress >= 500 || received === total) {
              this.patch(id, { total, completed: received });
              lastProgress = performance.now();
            }
          },
        );
        signal.throwIfAborted();
        this.patch(id, {
          status: "completed",
          phase: "已完成",
          fileFormat: file.format,
          completed: file.size ?? 0,
          total: file.size ?? 0,
          artifacts: [
            {
              format: file.format,
              status: "ready",
              name: `${task.name}.${file.format}`,
              url: `/api/v1/novels/downloads/${encodeURIComponent(id)}/file`,
              size: file.size,
            },
          ],
        });
        return;
      }
      this.patch(id, {
        status: "running",
        phase: "读取目录",
        error: undefined,
        errorCode: undefined,
      });
      let plan = this.db.get<Plan>("plan", id);
      if (!plan) {
        const catalog = await this.engine.execute<Catalog>(
          "catalog",
          [row.raw, task.bookUrl],
          signal,
          task.sourceId,
        );
        signal.throwIfAborted();
        if (!catalog.tocComplete)
          throw new Error("目录未遍历完，拒绝创建不完整下载；请检查分页规则或目录页数");
        const indexes = catalog.chapters
          .map((_, index) => index)
          .slice(task.start - 1, task.all ? undefined : task.start - 1 + task.limit);
        if (!indexes.length) throw new Error("所选章节范围超出目录");
        plan = { catalog, indexes };
        this.db.save("plan", id, plan);
      }
      const directory = this.directory(id);
      await mkdir(directory, { recursive: true });
      signal.throwIfAborted();
      this.patch(id, { total: plan.indexes.length, completed: 0, phase: "下载章节" });
      let completed = 0;
      for (const index of plan.indexes) {
        signal.throwIfAborted();
        const chapter = plan.catalog.chapters[index];
        this.patch(id, { current: chapter.title });
        const file = this.chapterFile(id, index);
        let existing = false;
        try {
          existing = (await stat(file)).size > 0;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        }
        if (!existing) {
          let body: string | undefined;
          for (let attempt = 0; attempt < this.options.retries; attempt++) {
            try {
              body = await this.engine.execute<string>(
                "chapter",
                [row.raw, chapter, plan.catalog],
                signal,
                task.sourceId,
              );
              break;
            } catch (error) {
              signal.throwIfAborted();
              if (attempt + 1 === this.options.retries) throw error;
              await delay(1000 * 2 ** attempt, undefined, { signal });
            }
          }
          signal.throwIfAborted();
          const staged = `${file}.tmp`;
          await writeFile(staged, body!, "utf8");
          signal.throwIfAborted();
          await rename(staged, file);
        }
        signal.throwIfAborted();
        this.patch(id, { completed: ++completed });
      }
      this.patch(id, { phase: "生成 EPUB / TXT", current: undefined });
      await this.export(id, plan, signal);
      signal.throwIfAborted();
      const artifacts = await Promise.all(
        (["epub", "txt"] as const).map(async (format) => ({
          format,
          status: "ready" as const,
          name: `${this.exportName(task)}.${format}`,
          url: `/api/v1/novels/downloads/${encodeURIComponent(id)}/${format}`,
          size: (await stat(path.join(directory, `book.${format}`))).size,
        })),
      );
      signal.throwIfAborted();
      this.patch(id, { status: "completed", phase: "已完成", artifacts });
      this.quality?.record("novel", source.task.sourceId, version, {
        id: `${id}:completed`,
        operation: "download",
        elapsedMs: performance.now() - started,
      });
    } catch (error) {
      if (!signal.aborted && error instanceof SourceError)
        this.quality?.record("novel", source.task.sourceId, version, {
          id: `${id}:failed`,
          operation: "download",
          elapsedMs: performance.now() - started,
          errorCode: error.code,
        });
      if (!signal.aborted)
        this.patch(id, {
          status: "failed",
          phase: "下载失败",
          error: error instanceof Error ? error.message : String(error),
          errorCode:
            error instanceof SourceError || error instanceof AppError
              ? error.code
              : "DOWNLOAD_ERROR",
        });
    }
  }
  private async export(id: string, plan: Plan, signal: AbortSignal) {
    const task = this.record(id).task;
    await this.exportTxt(id, plan, signal);
    await writeEpub(
      { ...task, name: this.exportName(task) },
      plan.indexes.map((index) => ({
        title: plan.catalog.chapters[index].title,
        file: this.chapterFile(id, index),
      })),
      path.join(this.directory(id), "book.epub"),
      signal,
    );
  }
  private async exportTxt(id: string, plan: Plan, signal: AbortSignal) {
    const task = this.record(id).task;
    const file = path.join(this.directory(id), "book.txt");
    const staged = `${file}.tmp`;
    try {
      const handle = await open(staged, "w");
      try {
        signal.throwIfAborted();
        await handle.writeFile(
          `${this.exportName(task)}\n${task.author ? `作者：${task.author}\n` : ""}\n`,
        );
        let bytes = 0;
        for (const index of plan.indexes) {
          const body = await readFile(this.chapterFile(id, index), { encoding: "utf8", signal });
          signal.throwIfAborted();
          bytes += Buffer.byteLength(body);
          if (bytes > 200 * 1024 * 1024) throw new Error("小说正文超过 200 MiB，停止导出");
          await handle.writeFile(`${plan.catalog.chapters[index].title}\n\n${body}\n\n`);
        }
      } finally {
        await handle.close();
      }
      signal.throwIfAborted();
      await rename(staged, file);
    } finally {
      await rm(staged, { force: true });
    }
  }
  private exportName(task: Task) {
    return task.all
      ? task.name
      : `${task.name}（节选：目录第 ${task.start}–${task.start + task.total - 1} 项）`;
  }
  async openExport(id: string, format: "epub" | "txt") {
    const task = this.record(id).task;
    if (task.fileFormat && task.fileFormat !== format)
      throw new AppError("VALIDATION_ERROR", "请下载该任务的原始文件格式");
    if (task.status !== "completed")
      throw new AppError("DOWNLOAD_NOT_COMPLETED", "选定章节尚未全部下载成功");
    const file = path.join(this.directory(id), `book.${format}`);
    await stat(file);
    return { name: `${this.exportName(task)}.${format}`, stream: createReadStream(file) };
  }
  close() {
    return this.scheduler.close().catch(this.onError);
  }
  async openFile(id: string) {
    const task = this.record(id).task;
    if (
      task.status !== "completed" ||
      !task.fileFormat ||
      !/^[a-z0-9]{1,12}$/.test(task.fileFormat)
    )
      throw new AppError("DOWNLOAD_NOT_COMPLETED", "整本文件尚未下载完成");
    const file = path.join(this.directory(id), `book.${task.fileFormat}`);
    await stat(file);
    return { name: `${task.name}.${task.fileFormat}`, stream: createReadStream(file) };
  }
}
