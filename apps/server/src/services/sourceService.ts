import type { SourceInstallStage, SourceProgress, SourceBatchEvent } from "../types/source.js";
import path from "node:path";
import { parseSourceKey } from "@mansou/core";
import { AppError } from "../errors.js";
import type {
  SourceRegistry,
  SourceProvider,
  SourceMetadata,
  ImageInput,
  LoginInput,
} from "@mansou/core";
import type { StorageDatabase } from "@mansou/storage";
import { PluginManager } from "@mansou/plugin-runtime";
import { SourceRepositoryService } from "../repositories/sourceRepository.js";
import type { SourceQualityService } from "./sourceQuality.js";
import type { ZlibraryProvider } from "../sources/zlibrary/provider.js";
import { ZLIBRARY_KEY } from "../sources/zlibrary/client.js";

/** Application workflows; no Venera objects or executor details enter this service. */
export class SourceService implements SourceRegistry {
  private pending: Promise<unknown> = Promise.resolve();
  private closing = false;
  private installations = new Map<
    string,
    {
      reference: string;
      promise: Promise<unknown>;
      stage: SourceInstallStage;
      listeners: Set<SourceProgress>;
    }
  >();
  private reloadPromise?: Promise<Array<SourceMetadata & { filePath: string }>>;
  constructor(
    private readonly manager: PluginManager,
    private readonly repository: SourceRepositoryService,
    private readonly storage: StorageDatabase,
    private readonly quality?: SourceQualityService,
    private readonly native?: ZlibraryProvider,
  ) {}
  get(key: string): SourceProvider {
    if (this.closing) throw new AppError("APP_CLOSING", "服务正在关闭");
    if (key === ZLIBRARY_KEY && this.native) {
      if (!this.native.state().enabled)
        throw new AppError("SOURCE_NOT_LOADED", "请先启用 Z-Library 漫画源");
      return this.native;
    }
    return this.manager.get(key);
  }
  list() {
    return [
      ...this.manager.list(),
      ...(this.native?.state().enabled ? [this.native.info()] : []),
    ].map((source) => ({ ...source, quality: this.quality?.snapshot("comic", source.key) }));
  }
  all() {
    return [
      ...this.manager.listInstalled(),
      ...(this.native?.state().enabled ? [this.native.info()] : []),
    ].map((source) => ({
      ...source,
      enabled: true,
      hasSearch: source.capabilities.search,
      hasComic: source.capabilities.details,
      quality: this.quality?.snapshot("comic", source.key),
    }));
  }
  loadScript(filePath: string) {
    return this.mutate(() => this.loadSourceScript(filePath));
  }
  private async loadSourceScript(filePath: string) {
    const key =
      this.storage.listSources().find((source) => source.script_path === filePath)?.key ??
      decodeURIComponent(path.basename(filePath, ".js"));
    const identity = parseSourceKey(key);
    const loaded = await this.manager.load(
      filePath,
      identity ? { sourceKey: key, originalSourceKey: identity.originalKey } : undefined,
    );
    const existing = this.storage.getSource(loaded.key);
    this.storage.upsertSource({
      key: loaded.key,
      name: loaded.name,
      version: loaded.version,
      scriptPath: filePath,
      scriptUrl: existing?.script_url ?? undefined,
      hash: existing?.hash ?? undefined,
    });
    return loaded;
  }
  loadInstalled() {
    return (this.reloadPromise ??= this.mutate(() => this.reload()).finally(() => {
      this.reloadPromise = undefined;
    }));
  }
  private async reload() {
    const scripts = await this.repository.listInstalledScripts();
    await this.manager.close();
    const loaded: Array<SourceMetadata & { filePath: string }> = [];
    for (const filePath of scripts) {
      const metadata =
        this.storage.listSources().find((source) => source.script_path === filePath) ??
        this.storage.getSource(path.basename(filePath, ".js"));
      if (metadata?.enabled === 0) continue;
      try {
        loaded.push(await this.loadSourceScript(filePath));
      } catch {
        /* Manager records load errors for the diagnostics endpoint. */
      }
    }
    return loaded;
  }
  install(source: string, onProgress?: SourceProgress) {
    if (this.closing) return Promise.reject(new AppError("APP_CLOSING", "服务正在关闭"));
    const key = source.split("#")[0];
    const pending = this.installations.get(key);
    if (pending) {
      if (pending.reference !== source)
        return Promise.reject(new AppError("SOURCE_BUSY", "该漫画源的另一个脚本版本正在安装"));
      if (onProgress) {
        pending.listeners.add(onProgress);
        void Promise.resolve()
          .then(() => onProgress(pending.stage))
          .catch(() => {});
      }
      return pending.promise;
    }
    const listeners = new Set<SourceProgress>(onProgress ? [onProgress] : []);
    const report: SourceProgress = async (stage) => {
      const current = this.installations.get(key);
      if (current) current.stage = stage;
      // 进度连接异常不回滚正在执行的安装；同源请求共享真实阶段。
      await Promise.all(
        [...listeners].map((listener) =>
          Promise.resolve()
            .then(() => listener(stage))
            .catch(() => {}),
        ),
      );
    };
    const result = this.prepareInstallation(source, report).finally(() =>
      this.installations.delete(key),
    );
    this.installations.set(key, { reference: source, promise: result, stage: "index", listeners });
    return result;
  }
  private async prepareInstallation(source: string, report: SourceProgress) {
    const commit = await this.repository.prepareInstall(
      source,
      this.storage.getSource(source.split("#")[0])?.script_url,
      report,
    );
    await report("waiting");
    return this.mutate(async () => {
      void report("activating");
      return this.installSource(commit);
    });
  }
  private async installSource(
    commit: Awaited<ReturnType<SourceRepositoryService["prepareInstall"]>>,
  ) {
    let loaded!: SourceMetadata & { filePath: string };
    const installed = await commit(async (filePath, key, originalKey) => {
      loaded = await this.manager.load(filePath, {
        sourceKey: key,
        originalSourceKey: originalKey,
      });
    });
    this.storage.upsertSource({
      key: loaded.key,
      name: loaded.name,
      version: loaded.version,
      scriptPath: installed.filePath,
      scriptUrl: installed.scriptUrl,
      hash: installed.hash,
      enabled: true,
    });
    const metadata = this.storage.getSource(loaded.key);
    if (metadata?.enabled === 0) await this.manager.unload(loaded.key);
    return { installed, loaded: { key: loaded.key, name: loaded.name, version: loaded.version } };
  }
  async batch(
    sources: string[],
    action: "install" | "enable" | "disable" | "uninstall",
    onEvent?: (event: SourceBatchEvent) => void | Promise<void>,
  ) {
    const items = [...new Set(sources)];
    const results: Array<{ source: string; ok: boolean; error?: string }> = new Array(items.length);
    const emit = async (event: SourceBatchEvent) => {
      await onEvent?.(event);
    };
    await emit({ type: "start", sources: items });
    for (const source of items) await emit({ type: "progress", source, stage: "queued" });
    let cursor = 0;
    const worker = async () => {
      while (cursor < items.length) {
        const index = cursor++;
        const source = items[index];
        try {
          if (action === "install")
            await this.install(source, (stage) => emit({ type: "progress", source, stage }));
          else if (action === "uninstall") {
            await emit({ type: "progress", source, stage: "applying" });
            await this.uninstall(source);
          } else {
            await emit({ type: "progress", source, stage: "applying" });
            if (!(await this.setEnabled(source, action === "enable")))
              throw new AppError("SOURCE_NOT_FOUND", "漫画源不存在");
          }
          results[index] = { source, ok: true };
        } catch (error) {
          results[index] = {
            source,
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          };
        }
        await emit({ type: "result", result: results[index] });
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, items.length) }, worker));
    await emit({ type: "complete", results });
    return { results };
  }
  setEnabled(key: string, enabled: boolean) {
    return this.mutate(async () => {
      if (key === ZLIBRARY_KEY && this.native) {
        this.native.setEnabled(enabled);
        this.quality?.setEnabled("comic", key, enabled);
        return this.nativeMetadata()!;
      }
      const source = this.storage.getSource(key);
      if (!source) return null;
      this.quality?.setEnabled("comic", key, enabled);
      if (enabled) {
        if (!this.manager.list().some((loaded) => loaded.key === key)) {
          const scripts = await this.repository.listInstalledScripts();
          const filePath =
            scripts.find((file) => file === source.script_path) ??
            scripts.find((file) => path.basename(file, ".js") === key);
          if (!filePath)
            throw new AppError("SOURCE_NOT_FOUND", "Installed source script not found");
          const identity = parseSourceKey(key);
          await this.manager.load(
            filePath,
            identity ? { sourceKey: key, originalSourceKey: identity.originalKey } : undefined,
          );
        }
      } else await this.manager.unload(key);
      return { ...this.storage.setSourceEnabled(key, enabled)!, favorite: source.favorite === 1 };
    });
  }
  setFavorite(key: string, favorite: boolean) {
    return this.mutate(async () => {
      if (key === ZLIBRARY_KEY && this.native) {
        this.native.setFavorite(favorite);
        return this.nativeMetadata()!;
      }
      if (!this.storage.getSource(key)) throw new AppError("SOURCE_NOT_FOUND", "漫画源不存在");
      this.storage.setSourceFavorite(key, favorite);
      return (await this.metadata()).find((source) => source.key === key)!;
    });
  }
  uninstall(key: string): Promise<{ ok: boolean }> {
    const installation = this.installations.get(key);
    // 同源卸载等待安装结束，避免下载完成后重新写回已卸载的源。
    if (installation)
      return installation.promise.catch(() => undefined).then(() => this.uninstall(key));
    return this.mutate(async () => {
      if (key === ZLIBRARY_KEY) throw new AppError("VALIDATION_ERROR", "内置 Z-Library 源可停用");
      const source = this.storage.getSource(key);
      if (!source) throw new AppError("SOURCE_NOT_FOUND", "漫画源不存在");
      if (
        this.storage
          .listDownloads()
          .some(
            (task) =>
              task.sourceKey === key && (task.status === "queued" || task.status === "running"),
          )
      )
        throw new AppError("DOWNLOAD_BUSY", "请先暂停或取消该源的下载任务，再卸载");
      await this.repository.removeScript(source.script_path);
      await this.manager.unload(key);
      this.quality?.delete("comic", key);
      this.storage.deleteSource(key);
      return { ok: true };
    });
  }
  async metadata() {
    const searchable = new Set(
      this.manager
        .list()
        .filter((source) => source.capabilities.search)
        .map((source) => source.key),
    );
    const sources = await this.repository.withAvailableUpdates(
      this.storage.listSources().map((source) => ({
        ...source,
        favorite: source.favorite === 1,
        hasSearch: searchable.has(source.key),
        canUninstall: this.repository.canUninstall(source.script_path),
        health: this.manager.health(source.key),
        quality: this.quality?.snapshot("comic", source.key),
      })),
    );
    return [...sources, ...(this.native ? [this.nativeMetadata()!] : [])];
  }
  private nativeMetadata() {
    if (!this.native) return undefined;
    const state = this.native.state();
    return {
      ...this.native.info(),
      hasSearch: true,
      enabled: Number(state.enabled),
      favorite: state.favorite,
      canUninstall: false,
      script_path: null,
      script_url: null,
      hash: "zlibrary-v1",
      installed_at: null,
      updated_at: null,
      subscriptionName: "内置数据源",
      originalKey: "zlibrary",
      health: this.manager.health(ZLIBRARY_KEY),
      quality: this.quality?.snapshot("comic", ZLIBRARY_KEY),
    };
  }
  searchOptions(key: string) {
    this.get(key);
    return this.list().find((source) => source.key === key)!.searchOptions;
  }
  searchRecommendations(key: string) {
    return this.get(key).searchRecommendations();
  }
  comicDetails(key: string, id: string) {
    return this.get(key).comicDetails(id);
  }
  comicPages(key: string, id: string, episode?: string | null) {
    return this.get(key).comicPages(id, episode);
  }
  async loadImageBytes(key: string, input: ImageInput) {
    const result = await this.get(key).loadImageBytes(input);
    return { ...result, data: Buffer.from(result.data) };
  }
  sourceSettings(key: string) {
    return this.get(key).settings();
  }
  updateSourceSettings(key: string, values: Record<string, unknown>) {
    return this.get(key).updateSettings(values);
  }
  clearSourceSettings(key: string) {
    return this.get(key).resetSettings();
  }
  invokeSetting(key: string, setting: string) {
    return this.get(key).invokeSetting(setting);
  }
  respondToDialog(key: string, id: string, buttonIndex: number | null) {
    return this.get(key).respondToDialog(id, buttonIndex);
  }
  auth(key: string) {
    return this.get(key).auth();
  }
  login(key: string, input: LoginInput, signal?: AbortSignal) {
    if (key === ZLIBRARY_KEY && this.native) {
      this.get(key);
      return this.native.login(input, signal);
    }
    return this.get(key).login(input);
  }
  logout(key: string) {
    return this.get(key).logout();
  }
  cookies(key: string) {
    return this.get(key).cookies();
  }
  importCookies(
    key: string,
    url: string,
    values: Array<string | Record<string, unknown>> | string,
  ) {
    return this.get(key).importCookies(url, values);
  }
  clearCookies(key: string) {
    return this.get(key).clearCookies();
  }
  diagnostics() {
    return this.manager.diagnostics();
  }
  private mutate<T>(operation: () => Promise<T>): Promise<T> {
    if (this.closing) return Promise.reject(new AppError("APP_CLOSING", "Service is closing"));
    const result = this.pending.then(operation);
    this.pending = result.catch(() => undefined);
    return result;
  }
  async close() {
    this.closing = true;
    await Promise.allSettled([...this.installations.values()].map((item) => item.promise));
    await this.pending;
    await this.manager.close();
  }
}
