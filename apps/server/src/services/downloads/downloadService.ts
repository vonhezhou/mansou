import path from "node:path";
import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { rm, stat, rename, readdir } from "node:fs/promises";
import type { DownloadTask } from "@mansou/storage";
import { AppError } from "../../errors.js";
import { zipDirectory } from "./archive.js";
import { DownloadRepository } from "./downloadRepository.js";
import { DownloadRunner, classifyDownloadError } from "./downloadRunner.js";
import { DownloadScheduler } from "./downloadScheduler.js";
import type { SourceQualityService } from "../sourceQuality.js";
import { PluginRuntimeError } from "@mansou/plugin-runtime";
export type { DownloadTask } from "@mansou/storage";

type DownloadInput = {
  sourceKey: string;
  comicId: string;
  episodeId?: string;
  all?: boolean;
  downloadDir?: string;
  destination?: DownloadTask["destination"];
};
const terminal = new Set(["completed", "failed", "cancelled"]);

export class DownloadService {
  private readonly scheduler: DownloadScheduler;
  private readonly listeners = new Set<(tasks: DownloadTask[]) => void>();
  private readonly serializedListeners = new Set<(snapshot: string) => void>();
  private changeTimer?: ReturnType<typeof setTimeout>;
  private readonly deleting = new Map<string, Promise<DownloadTask>>();
  private readonly contentExecutions = new Set<string>();
  private initialized = false;
  private closing?: Promise<void>;
  constructor(
    private readonly repository: DownloadRepository,
    private readonly runner: DownloadRunner,
    concurrency: number,
    private readonly onError: (error: unknown) => void,
    private readonly resolveDirectory: (
      value?: string,
      destination?: DownloadTask["destination"],
    ) => string | undefined = (value) => value,
    private readonly quality?: SourceQualityService,
    private readonly classifyDirectory?: (value: string) => DownloadTask["destination"],
  ) {
    this.scheduler = new DownloadScheduler(
      concurrency,
      () =>
        this.repository
          .all()
          .filter(
            (task) =>
              !this.deleting.has(task.id) &&
              (task.status === "queued" ||
                (task.status === "completed" && task.archive?.status === "pending")),
          )
          .map((task) => task.id),
      (id, signal) => this.run(id, signal),
      onError,
    );
  }

  async init() {
    if (this.initialized) return;
    this.assertOpen();
    for (const task of this.repository.all()) {
      if (task.outputDir && task.archive) await this.cleanArchiveTemporaryFiles(task);
      const resume = task.status === "running" || task.status === "queued";
      this.repository.save({
        ...task,
        contentRevision: task.contentRevision ?? 0,
        archive:
          task.archive?.status === "preparing"
            ? { ...task.archive, status: "pending" }
            : task.archive,
        downloadDir: task.downloadDir ?? this.runner.defaultDirectory,
        logs: task.logs ?? [],
        phase: task.phase ?? task.status,
      });
      if (resume)
        this.update(
          task.id,
          {
            status: "queued",
            phase: "queued",
            error: undefined,
            errorCode: undefined,
            recovered: true,
            current: undefined,
          },
          "Task recovered after service restart",
        );
    }
    this.initialized = true;
    this.scheduler.kick();
  }
  all() {
    const tasks = this.repository.all();
    return tasks.map((task) => this.withDestination(task, tasks));
  }
  find(id: string) {
    const task = this.repository.find(id);
    return task ? this.withDestination(task) : task;
  }
  private withDestination(task: DownloadTask, tasks?: DownloadTask[]): DownloadTask {
    const { contentRevision, archiveRevision, archive, ...publicTask } = task;
    void contentRevision;
    const artifact =
      archive &&
      archive.status === "ready" &&
      archiveRevision !== this.archiveVersion(task.outputDir!, tasks)
        ? { ...archive, status: "failed" as const, error: "内容已更新，请重新准备 CBZ" }
        : archive;
    return {
      ...publicTask,
      artifacts:
        task.fileFormat === "pending"
          ? []
          : task.fileFormat
            ? [
                {
                  format: task.fileFormat,
                  status:
                    task.status === "completed"
                      ? "ready"
                      : ["failed", "cancelled"].includes(task.status)
                        ? "failed"
                        : "pending",
                  error: ["failed", "cancelled"].includes(task.status)
                    ? (task.error ?? "任务已取消")
                    : undefined,
                  name: `${task.title ?? task.comicId}.${task.fileFormat}`,
                  url: `/api/v1/downloads/${encodeURIComponent(task.id)}/file`,
                  ...(task.status === "completed" ? { size: task.completed } : {}),
                },
              ]
            : artifact
              ? [artifact]
              : [],
      destination:
        task.destination ??
        (task.downloadDir ? this.classifyDirectory?.(task.downloadDir) : undefined) ??
        "custom",
    };
  }
  items(id: string) {
    return this.find(id) ? this.repository.items(id) : null;
  }

  itemsPage(id: string, offset: number, limit: number, failedOnly: boolean) {
    return this.find(id) ? this.repository.itemsPage(id, offset, limit, failedOnly) : null;
  }

  create(input: DownloadInput) {
    this.assertOpen();
    const downloadDir = this.resolveDirectory(input.downloadDir, input.destination);
    const episodeId = input.episodeId ?? "_default";
    const tasks = this.repository.forComic(input.sourceKey, input.comicId);
    if (tasks.some((task) => this.deleting.has(task.id))) {
      throw new AppError("DOWNLOAD_BUSY", "Wait for the previous download to be deleted");
    }
    const existing = tasks.find(
      (task) =>
        !this.deleting.has(task.id) &&
        task.downloadDir === downloadDir &&
        Boolean(task.all) === Boolean(input.all) &&
        (input.all || task.episodeId === episodeId || task.episodeId === "__all__") &&
        ["queued", "running", "paused", "completed"].includes(task.status),
    );
    if (existing) return this.withDestination(existing);
    const now = new Date().toISOString();
    const task: DownloadTask = {
      id: randomUUID(),
      downloadDir,
      destination:
        input.destination ??
        (downloadDir ? this.classifyDirectory?.(downloadDir) : undefined) ??
        "custom",
      sourceKey: input.sourceKey,
      comicId: input.comicId,
      all: input.all,
      episodeId,
      status: "queued",
      phase: "queued",
      total: 0,
      completed: 0,
      logs: [],
      contentRevision: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.repository.save(task);
    this.emitChange(true);
    if (this.initialized) this.scheduler.kick();
    return this.find(task.id)!;
  }
  rerun(id: string) {
    const task = this.editable(id);
    return task ? this.create(task) : null;
  }
  pause(id: string) {
    const task = this.editable(id);
    if (!task || !["queued", "running"].includes(task.status)) return task;
    this.scheduler.stop(id);
    return this.update(
      id,
      {
        status: "paused",
        phase: "paused",
        current: undefined,
        error: undefined,
        errorCode: undefined,
      },
      "Task paused by user",
    );
  }
  cancel(id: string) {
    const task = this.editable(id);
    const stored = this.repository.find(id);
    if (
      stored?.status === "completed" &&
      ["pending", "preparing"].includes(stored.archive?.status ?? "")
    ) {
      this.scheduler.stop(id);
      return this.update(id, {
        archive: { ...stored.archive!, status: "failed", error: "CBZ 准备已取消，可重新准备" },
      });
    }
    if (!task || terminal.has(task.status)) return task;
    this.scheduler.stop(id);
    return this.update(
      id,
      {
        status: "cancelled",
        phase: "cancelled",
        current: undefined,
        error: "Cancelled by user",
        errorCode: "CANCELLED",
      },
      "Task cancelled by user",
    );
  }
  resume(id: string) {
    const task = this.editable(id);
    if (!task || !["paused", "failed"].includes(task.status)) return task;
    this.scheduler.stop(id);
    const updated = this.update(
      id,
      {
        status: "queued",
        phase: "queued",
        current: undefined,
        error: undefined,
        errorCode: undefined,
      },
      "Task resumed by user",
    );
    if (this.initialized) this.scheduler.kick();
    return updated;
  }
  async delete(id: string, deleteFiles = false) {
    this.assertOpen();
    const pending = this.deleting.get(id);
    if (pending) return pending;
    const task = this.find(id);
    if (!task) return null;
    // Mark before yielding: no new execution may use this task while deletion waits.
    const deleting = Promise.resolve()
      .then(async () => {
        this.scheduler.stop(id);
        await this.scheduler.wait(id);
        if (deleteFiles && task.outputDir) {
          await rm(task.outputDir, { recursive: true, force: true });
          await rm(this.archivePath(task), { force: true });
        }
        const deleted = this.find(id) ?? task;
        this.repository.delete(id);
        this.emitChange(true);
        return deleted;
      })
      .finally(() => {
        this.deleting.delete(id);
        this.scheduler.kick();
      });
    this.deleting.set(id, deleting);
    this.scheduler.stop(id);
    if (!terminal.has(task.status))
      this.update(id, { status: "cancelled", phase: "cancelled", current: undefined });
    return deleting;
  }
  async exportCbz(id: string) {
    this.editable(id);
    const task = this.repository.find(id);
    if (!task) return null;
    if (task.fileFormat)
      throw new AppError("VALIDATION_ERROR", "此任务提供原始文件，请使用文件下载接口");
    if (task.status !== "completed" || !task.outputDir)
      throw new AppError("DOWNLOAD_NOT_COMPLETED", "Only completed download tasks can be exported");
    if (["pending", "preparing"].includes(task.archive?.status ?? "")) return this.find(id);
    if (
      task.archive?.status === "ready" &&
      task.archiveRevision === this.archiveVersion(task.outputDir)
    ) {
      try {
        await stat(this.archivePath(task));
        this.editable(id);
        return this.find(id);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
    // 文件检查会让出执行权，重新确认任务没有被删除或被另一请求开始准备。
    this.editable(id);
    const latest = this.repository.find(id);
    if (!latest) return null;
    if (["pending", "preparing"].includes(latest.archive?.status ?? "")) return this.find(id);
    this.update(id, {
      archive: {
        format: "cbz",
        status: "pending",
        name: `${task.title ?? task.comicId}.cbz`,
        url: `/api/v1/downloads/${encodeURIComponent(id)}/cbz`,
      },
      archiveRevision: undefined,
    });
    if (this.initialized) this.scheduler.kick();
    return this.find(id);
  }
  private async cleanArchiveTemporaryFiles(task: DownloadTask) {
    const archivePath = this.archivePath(task);
    const directory = path.dirname(archivePath);
    let entries: string[];
    try {
      entries = await readdir(directory);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
      throw error;
    }
    const prefix = `${path.basename(archivePath)}.`;
    await Promise.all(
      entries
        .filter(
          (entry) =>
            entry.startsWith(prefix) &&
            /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\.tmp$/.test(
              entry.slice(prefix.length),
            ),
        )
        .map((entry) => rm(path.join(directory, entry), { force: true })),
    );
  }
  private relatedContentBusy(task: DownloadTask) {
    return this.relatedTasks(task.outputDir!).some(
      (other) => other.status === "running" || this.contentExecutions.has(other.id),
    );
  }
  private executeContent<T>(id: string, work: (signal: AbortSignal) => Promise<T>) {
    const done = this.scheduler.execute(id, async (signal) => {
      try {
        return await work(signal);
      } finally {
        this.contentExecutions.delete(id);
      }
    });
    this.contentExecutions.add(id);
    return done;
  }
  private archivePath(task: DownloadTask) {
    return `${task.outputDir}.${task.id}.cbz`;
  }
  private relatedTasks(directory: string, tasks = this.repository.all()) {
    const contains = (parent: string, child: string) => {
      const relative = path.relative(parent, child);
      return (
        !relative ||
        (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative))
      );
    };
    return tasks.filter(
      (task) =>
        task.outputDir &&
        (contains(directory, task.outputDir) || contains(task.outputDir, directory)),
    );
  }
  private archiveVersion(directory: string, tasks = this.repository.all()) {
    return JSON.stringify(
      this.relatedTasks(directory, tasks).map((task) => [task.id, task.contentRevision ?? 0]),
    );
  }
  private async runArchive(task: DownloadTask, signal: AbortSignal) {
    const version = this.archiveVersion(task.outputDir!);
    const temporary = `${this.archivePath(task)}.${randomUUID()}.tmp`;
    this.update(task.id, { archive: { ...task.archive!, status: "preparing" } });
    try {
      signal.throwIfAborted();
      if (this.relatedContentBusy(task))
        throw new Error("共享图片正在下载或重试，请等待完成后重新准备 CBZ");
      const plan = this.repository.plan(task.id);
      if (!plan)
        throw new Error("下载任务缺少章节清单，请先删除旧任务记录（保留文件）再创建下载任务");
      const files: Array<{ full: string; relative: string }> = [];
      for (const [chapterIndex, episode] of plan.episodes.entries()) {
        if (!episode.images?.length) throw new Error("章节图片清单为空，拒绝生成不完整 CBZ");
        for (const [pageIndex, key] of episode.images.entries()) {
          signal.throwIfAborted();
          const full = await this.repository.completedFile(task.id, key);
          if (!full) throw new Error("已下载图片缺失，请恢复下载后重新准备 CBZ");
          files.push({
            full,
            relative: `${String(chapterIndex + 1).padStart(5, "0")}/${String(pageIndex + 1).padStart(6, "0")}${path.extname(full)}`,
          });
        }
      }
      await zipDirectory(task.outputDir!, temporary, files, signal);
      signal.throwIfAborted();
      if (version !== this.archiveVersion(task.outputDir!))
        throw new Error("打包期间内容发生变化，请重新准备 CBZ");
      const size = (await stat(temporary)).size;
      signal.throwIfAborted();
      await rename(temporary, this.archivePath(task));
      signal.throwIfAborted();
      if (this.relatedContentBusy(task) || version !== this.archiveVersion(task.outputDir!))
        throw new Error("打包期间内容发生变化，请重新准备 CBZ");
      this.update(task.id, {
        archive: { ...task.archive!, status: "ready", size },
        archiveRevision: version,
      });
    } catch (error) {
      if (!signal.aborted && !this.deleting.has(task.id))
        this.update(task.id, {
          archive: {
            ...task.archive!,
            status: "failed",
            error: error instanceof Error ? error.message : String(error),
          },
        });
    } finally {
      await rm(temporary, { force: true });
    }
  }
  async openCbz(id: string) {
    this.editable(id);
    const task = this.repository.find(id);
    if (!task) return null;
    if (task.fileFormat)
      throw new AppError("VALIDATION_ERROR", "此任务提供原始文件，请使用文件下载接口");
    if (
      task.archive?.status !== "ready" ||
      task.archiveRevision !== this.archiveVersion(task.outputDir!)
    )
      throw new AppError("DOWNLOAD_NOT_COMPLETED", "请先准备 CBZ 并等待成品就绪");
    const file = this.archivePath(task);
    try {
      await stat(file);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      this.update(id, {
        archive: { ...task.archive, status: "failed", error: "CBZ 文件缺失，请重新准备" },
      });
      throw new AppError("DOWNLOAD_NOT_COMPLETED", "CBZ 文件缺失，请重新准备");
    }
    return {
      path: file,
      name: task.archive.name,
      size: task.archive.size,
      stream: createReadStream(file),
    };
  }
  async openFile(id: string) {
    const task = this.editable(id);
    if (!task) return null;
    if (
      task.status !== "completed" ||
      !task.outputDir ||
      !task.fileFormat ||
      !/^[a-z0-9]{1,12}$/.test(task.fileFormat)
    )
      throw new AppError("DOWNLOAD_NOT_COMPLETED", "整本文件尚未下载完成");
    const file = path.join(task.outputDir, `book.${task.fileFormat}`);
    await stat(file);
    return {
      name: `${task.title ?? task.comicId}.${task.fileFormat}`,
      stream: createReadStream(file),
    };
  }
  async retryImage(id: string, imageKey: string) {
    const task = this.retryable(id);
    if (!task) return null;
    return this.executeContent(id, (signal) => this.retry(task, imageKey, signal));
  }
  async retryFailedImages(id: string) {
    const task = this.retryable(id);
    if (!task) return null;
    return this.executeContent(id, async (signal) => {
      const results = [];
      const retryImage = this.runner.createImageRetry(task, signal);
      for (const imageKey of this.repository.failedImageKeys(id)) {
        signal.throwIfAborted();
        try {
          const result = await this.retry(task, imageKey, signal, retryImage);
          results.push({
            imageKey,
            ok: true,
            item: result.item,
          });
        } catch (error) {
          signal.throwIfAborted();
          results.push({
            imageKey,
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
      return { task: this.find(id), retried: results.length, results };
    });
  }
  private async retry(
    task: DownloadTask,
    imageKey: string,
    signal: AbortSignal,
    retryImage = (key: string) => this.runner.retryImage(task, key, signal),
  ) {
    // 在任何写入开始前改变版本，阻止并发打包发布旧版本或混合内容。
    this.update(task.id, {});
    const result = await retryImage(imageKey);
    signal.throwIfAborted();
    const latest = this.find(task.id)!;
    const updated = this.update(task.id, {
      completed: result.downloaded
        ? Math.min(latest.total, latest.completed + 1)
        : latest.completed,
    });
    return { task: updated, item: result.item };
  }
  private retryable(id: string) {
    const task = this.editable(id);
    if (task && (task.status === "queued" || task.status === "running"))
      throw new AppError("DOWNLOAD_BUSY", "Pause the task before retrying individual images");
    return task;
  }
  private async run(id: string, signal: AbortSignal) {
    const task = this.repository.find(id);
    if (!task || signal.aborted || this.deleting.has(id)) return;
    if (task.status === "completed" && task.archive?.status === "pending")
      return this.runArchive(task, signal);
    if (task.status !== "queued") return;
    const version = this.quality?.version("comic", task.sourceKey);
    const started = performance.now();
    const progress = (patch: Partial<DownloadTask>, log?: string) => {
      signal.throwIfAborted();
      if (this.deleting.has(id)) return;
      this.update(id, patch, log);
    };
    this.contentExecutions.add(id);
    try {
      progress({ status: "running" });
      const work = () => this.runner.run(task, signal, progress);
      await (this.quality ? this.quality.withSignal(signal, work) : work());
      progress({ status: "completed", phase: "completed", current: undefined }, "Task completed");
      if (version)
        this.quality?.record("comic", task.sourceKey, version, {
          id: `${id}:completed`,
          operation: "download",
          elapsedMs: performance.now() - started,
        });
    } catch (error) {
      // The command that aborted this execution already persisted its desired state.
      if (signal.aborted || this.deleting.has(id)) return;
      const classified = classifyDownloadError(error);
      if (version && error instanceof PluginRuntimeError)
        this.quality?.record("comic", task.sourceKey, version, {
          id: `${id}:failed`,
          operation: "download",
          elapsedMs: performance.now() - started,
          errorCode: error.code,
        });
      this.update(
        id,
        {
          status: "failed",
          phase: "failed",
          current: undefined,
          error: classified.message,
          errorCode: classified.code,
        },
        `${classified.code}: ${classified.message}`,
      );
    } finally {
      this.contentExecutions.delete(id);
    }
  }
  private update(id: string, patch: Partial<DownloadTask>, log?: string) {
    const previous = this.repository.find(id);
    if (!previous) return null;
    const task = { ...previous, ...patch, updatedAt: new Date().toISOString() };
    if (log)
      task.logs = [...task.logs, { time: task.updatedAt, phase: task.phase, message: log }].slice(
        -100,
      );
    if (!("archive" in patch)) task.contentRevision = (previous.contentRevision ?? 0) + 1;
    this.repository.save(task);
    this.emitChange(patch.status !== undefined || patch.archive !== undefined);
    return this.find(id);
  }
  subscribe(listener: (tasks: DownloadTask[]) => void) {
    this.listeners.add(listener);
    try {
      listener(this.all());
    } catch (error) {
      this.listeners.delete(listener);
      throw error;
    }
    return () => {
      this.listeners.delete(listener);
      if (!this.hasListeners()) this.clearChangeTimer();
    };
  }
  subscribeSerialized(listener: (snapshot: string) => void) {
    this.serializedListeners.add(listener);
    try {
      listener(JSON.stringify(this.all()));
    } catch (error) {
      this.serializedListeners.delete(listener);
      throw error;
    }
    return () => {
      this.serializedListeners.delete(listener);
      if (!this.hasListeners()) this.clearChangeTimer();
    };
  }
  private hasListeners() {
    return this.listeners.size > 0 || this.serializedListeners.size > 0;
  }
  private clearChangeTimer() {
    clearTimeout(this.changeTimer);
    this.changeTimer = undefined;
  }
  private emitChange(immediate = false) {
    if (immediate) {
      this.clearChangeTimer();
      this.publishChange();
    } else if (this.hasListeners() && !this.changeTimer) {
      // 进度仍立即落库，只合并广播；状态切换会立即发布并清除待发进度。
      this.changeTimer = setTimeout(() => {
        this.changeTimer = undefined;
        try {
          this.publishChange();
        } catch (error) {
          this.onError(error);
        }
      }, 100);
      this.changeTimer.unref();
    }
  }
  private publishChange() {
    if (!this.hasListeners()) return;
    const tasks = this.all();
    // SSE 订阅者共享不可变字符串，避免每个连接重复克隆及序列化完整任务列表。
    const serialized = this.serializedListeners.size ? JSON.stringify(tasks) : undefined;
    for (const listener of this.listeners) {
      try {
        listener(structuredClone(tasks));
      } catch (error) {
        this.onError(error);
      }
    }
    if (serialized !== undefined) {
      for (const listener of this.serializedListeners) {
        try {
          listener(serialized);
        } catch (error) {
          this.onError(error);
        }
      }
    }
  }
  private assertOpen() {
    if (this.scheduler.closing) throw new AppError("APP_CLOSING", "Service is closing");
  }
  private editable(id: string) {
    this.assertOpen();
    if (this.deleting.has(id)) throw new AppError("DOWNLOAD_BUSY", "Download is being deleted");
    return this.find(id);
  }
  close() {
    return (this.closing ??= this.shutdown());
  }
  private async shutdown() {
    const closing = this.scheduler.close();
    // Running tasks are queued for restart; explicit pauses/cancellations stay as-is.
    for (const task of this.repository.all()) {
      if (task.archive?.status === "preparing")
        this.update(task.id, { archive: { ...task.archive, status: "pending" } });
      if (task.status === "running")
        this.update(task.id, { status: "queued", phase: "queued", current: undefined });
    }
    await closing;
    await Promise.allSettled(this.deleting.values());
    this.clearChangeTimer();
    this.listeners.clear();
    this.serializedListeners.clear();
  }
}
