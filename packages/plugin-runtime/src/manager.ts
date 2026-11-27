import type { SourceProvider, SourceRegistry, SourceMetadata } from "@mansou/core";
import type { RuntimeOptions } from "./options.js";
import { WorkerExecutor } from "./executors/worker.js";
import {
  operations,
  type Executor,
  type Operation,
  type Arguments,
  type Result,
} from "./executors/protocol.js";
import { classifyPluginError, PluginRuntimeError } from "./errors.js";
import { SourceHealthTracker } from "./health.js";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

type QualityObserver = {
  loaded(key: string, version: string): void;
  completed(
    key: string,
    version: string,
    operation: Operation,
    elapsedMs: number,
    result?: unknown,
    errorCode?: string,
    retryAfterUntil?: number,
  ): void;
};

type Entry = {
  filePath: string;
  identity?: { sourceKey: string; originalSourceKey: string };
  restarting?: Promise<void>;
  executor: Executor;
  provider: SourceProvider;
  active: number;
  queue: Array<() => void>;
  closed: boolean;
  health: SourceHealthTracker;
  version: string;
};
type Diagnostic = {
  time: string;
  sourceKey?: string;
  operation: string;
  code: string;
  message: string;
  stack?: string[];
};
export class PluginManager implements SourceRegistry {
  private readonly entries = new Map<string, Entry>();
  private readonly errors: Diagnostic[] = [];
  constructor(
    private readonly options: RuntimeOptions,
    private readonly quality?: QualityObserver,
  ) {}
  async load(filePath: string, identity?: { sourceKey: string; originalSourceKey: string }) {
    let executor: Executor;
    let version: string;
    try {
      version = createHash("sha256")
        .update(await readFile(filePath))
        .digest("hex");
      executor = await WorkerExecutor.load(filePath, { ...this.options, ...identity });
    } catch (error) {
      this.record(undefined, "source.load", error);
      throw error;
    }
    const key = executor.metadata.key;
    const previous = this.entries.get(key);
    const entry: Entry = {
      filePath,
      identity,
      executor,
      provider: undefined as unknown as SourceProvider,
      active: 0,
      queue: [],
      closed: false,
      health: new SourceHealthTracker(),
      version,
    };
    // The executor transports only the explicitly allowed, typed source protocol.
    entry.provider = Object.fromEntries(
      [...operations].map((method) => [
        method,
        (...args: Arguments<Operation>) => this.invoke(entry, method as Operation, args),
      ]),
    ) as unknown as SourceProvider;
    try {
      this.quality?.loaded(key, version);
    } catch (error) {
      await executor.close();
      throw error;
    }
    this.entries.set(key, entry);
    if (previous) await this.dispose(previous);
    return { ...executor.metadata, filePath };
  }
  get(key: string) {
    const entry = this.entries.get(key);
    if (!entry) throw new PluginRuntimeError("SOURCE_NOT_LOADED", `Source not loaded: ${key}`, key);
    return entry.provider;
  }
  list(): SourceMetadata[] {
    return [...this.entries.values()].map((entry) => entry.executor.metadata);
  }
  listInstalled() {
    return [...this.entries.values()].map((entry) => ({
      ...entry.executor.metadata,
      filePath: entry.filePath,
    }));
  }
  health(key: string) {
    return this.entries.get(key)?.health.snapshot() ?? new SourceHealthTracker().snapshot();
  }
  diagnostics() {
    return {
      isolation: "worker",
      loadedSources: this.list(),
      failedLoads: this.errors.filter((error) => error.operation === "source.load"),
      recentErrors: [...this.errors],
      workers: [...this.entries.values()].map((entry) => entry.executor.diagnostics()),
      sourceConcurrency: [...this.entries.values()].map((entry) => ({
        sourceKey: entry.executor.metadata.key,
        active: entry.active,
        queued: entry.queue.length,
      })),
    };
  }
  async unload(key: string) {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.entries.delete(key);
    await this.dispose(entry);
  }
  async close() {
    const entries = [...this.entries.values()];
    this.entries.clear();
    await Promise.all(entries.map((entry) => this.dispose(entry)));
  }
  private async dispose(entry: Entry) {
    entry.closed = true;
    for (const resume of entry.queue.splice(0)) resume();
    await entry.executor.close();
  }
  private async invoke<K extends Operation>(
    entry: Entry,
    operation: K,
    args: Arguments<K>,
  ): Promise<Result<K>> {
    if (entry.closed) throw new PluginRuntimeError("SOURCE_NOT_LOADED", "Source closed");
    if (entry.active >= Math.max(1, this.options.pluginSourceConcurrency))
      await new Promise<void>((resolve) => entry.queue.push(resolve));
    else entry.active++;
    if (entry.closed) throw new PluginRuntimeError("SOURCE_NOT_LOADED", "Source closed");
    const started = performance.now();
    let value: unknown;
    let errorCode: string | undefined;
    let retryAfterUntil: number | undefined;
    try {
      // 超时会终止 Worker；下一次获准执行时重建，才能真正检查站点是否恢复。
      if (entry.executor.diagnostics().status === "crashed") {
        entry.restarting ??= (async () => {
          const version = createHash("sha256")
            .update(await readFile(entry.filePath))
            .digest("hex");
          const executor = await WorkerExecutor.load(entry.filePath, {
            ...this.options,
            ...entry.identity,
          });
          if (entry.closed || executor.metadata.key !== entry.executor.metadata.key) {
            await executor.close();
            throw new PluginRuntimeError("SOURCE_NOT_LOADED", "源已停用或身份已变化");
          }
          const previous = entry.executor;
          entry.executor = executor;
          entry.version = version;
          this.quality?.loaded(executor.metadata.key, version);
          await previous.close();
        })().finally(() => {
          entry.restarting = undefined;
        });
        await entry.restarting;
      }
      if (entry.closed) throw new PluginRuntimeError("SOURCE_NOT_LOADED", "Source closed");
      const result = await entry.executor.call(operation, args);
      value = result;
      if (!entry.closed) entry.health.record(operation);
      return result;
    } catch (error) {
      this.record(entry.executor.metadata.key, operation, error);
      const classified = classifyPluginError(error, entry.executor.metadata.key, operation);
      errorCode = classified.code;
      retryAfterUntil = classified.retryAfterUntil;
      if (!entry.closed) entry.health.record(operation, classified.code);
      throw classified;
    } finally {
      const resume = entry.queue.shift();
      if (resume) resume();
      else entry.active--;
      if (!entry.closed)
        this.quality?.completed(
          entry.executor.metadata.key,
          entry.version,
          operation,
          performance.now() - started,
          value,
          errorCode,
          retryAfterUntil,
        );
    }
  }
  private record(sourceKey: string | undefined, operation: string, cause: unknown) {
    const error = classifyPluginError(cause, sourceKey, operation);
    this.errors.unshift({
      time: new Date().toISOString(),
      sourceKey,
      operation,
      code: error.code,
      message: error.message,
      stack: error.stack?.split("\n").slice(0, 6),
    });
    this.errors.length = Math.min(this.errors.length, 100);
  }
}
