import { useEffect, useRef, useState } from "react";
import { mansouApi } from "../api/mansou.js";
import type { RepositorySource, SettingsResponse, Source, SourceMetadata } from "../types.js";

import type {
  SourceOperation,
  SourceBatchAction,
  SourceInstallTask,
  SourceBatchEvent,
} from "../features/sources/types.js";

type RunWith = (setLoading: (value: boolean) => void, task: () => Promise<void>) => Promise<void>;

export function useSources(
  runWith: RunWith,
  sourceKey: string,
  setSourceKey: (value: string) => void,
  metadataActive = false,
) {
  const [installTasks, setInstallTasks] = useState<SourceInstallTask[]>([]);
  const installing = useRef(new Set<string>());
  const [installingSources, setInstallingSources] = useState<string[]>([]);
  const loadVersion = useRef(0);
  const loadedSources = useRef<Source[]>([]);
  const [managedSourceKey, setManagedSourceKey] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [availableSources, setAvailableSources] = useState<RepositorySource[]>([]);
  const [sourceMetadata, setSourceMetadata] = useState<SourceMetadata[]>([]);
  const [sourceSettings, setSourceSettings] = useState<SettingsResponse | null>(null);
  const [sourceSettingsKey, setSourceSettingsKey] = useState("");
  const [settingsJson, setSettingsJson] = useState("{}");
  const [cookieUrl, setCookieUrl] = useState("");
  const [cookieText, setCookieText] = useState("");
  const [sourceOperation, setSourceOperation] = useState<SourceOperation | null>(null);
  const [managingSources, setManagingSources] = useState(false);
  const [metadataRefreshError, setMetadataRefreshError] = useState(false);

  useEffect(() => {
    if (!metadataActive || managingSources || installingSources.length) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function refreshMetadata() {
      try {
        const metadata = await mansouApi.listSourceMetadata();
        if (!cancelled) {
          setSourceMetadata(metadata);
          setMetadataRefreshError(false);
        }
      } catch {
        if (!cancelled) setMetadataRefreshError(true);
      } finally {
        if (!cancelled) timer = setTimeout(refreshMetadata, 30_000);
      }
    }
    void refreshMetadata();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [metadataActive, managingSources, installingSources.length]);

  useEffect(() => {
    if (!sourceMetadata.some((source) => source.key === managedSourceKey))
      changeManagedSource(sourceMetadata[0]?.key ?? "");
  }, [sourceMetadata, managedSourceKey]);

  function changeManagedSource(value: string) {
    setManagedSourceKey(value);
    setSourceSettings(null);
    setSourceSettingsKey("");
    setSettingsJson("{}");
    setCookieUrl("");
    setCookieText("");
  }

  async function loadSources() {
    const version = ++loadVersion.current;
    const [installed, metadata] = await Promise.all([
      mansouApi.listInstalledSources(),
      mansouApi.listSourceMetadata(),
    ]);
    const nameCounts = new Map<string, number>();
    for (const source of installed)
      nameCounts.set(source.name, (nameCounts.get(source.name) ?? 0) + 1);
    const loaded = installed.map((source) => {
      const info = metadata.find((item) => item.key === source.key);
      // 仅同名源需要标注归属；未关联订阅不代表本地漫画。
      const qualifier = info?.subscriptionId ? info.subscriptionName : source.key;
      return {
        ...source,
        subscriptionId: info?.subscriptionId,
        subscriptionName: info?.subscriptionName,
        name:
          (nameCounts.get(source.name) ?? 0) > 1
            ? `${source.name} · ${qualifier ?? source.key}`
            : source.name,
      };
    });
    if (version !== loadVersion.current) return loadedSources.current;
    loadedSources.current = loaded;
    setSources(loaded);
    setSourceMetadata(metadata);
    const searchable = loaded.filter((source) => source.hasSearch);
    if (!searchable.some((source) => source.key === sourceKey))
      changeSourceKey(searchable[0]?.key ?? "");
    return loaded;
  }

  async function loadRepository() {
    const repository = await mansouApi.listAvailableSources();
    if (repository.length) {
      setAvailableSources(repository);
    } else {
      await fetchRepository();
    }
  }

  function repositorySaved(available: RepositorySource[]) {
    setAvailableSources(available);
    void runWith(setManagingSources, async () => {
      await loadSources();
    });
  }

  function changeSourceKey(value: string) {
    setSourceKey(value);
  }

  async function loadSourceSettings(nextSourceKey = managedSourceKey) {
    await runWith(setManagingSources, async () => {
      const data = await mansouApi.getSourceSettings(nextSourceKey);
      setSourceSettings(data);
      setSourceSettingsKey(nextSourceKey);
      setSettingsJson(JSON.stringify(data.values ?? {}, null, 2));
    });
  }

  async function saveSourceSettings() {
    await runWith(setManagingSources, async () => {
      await mansouApi.updateSourceSettings(managedSourceKey, JSON.parse(settingsJson));
      await loadSourceSettings(managedSourceKey);
    });
  }

  async function resetSourceSettings() {
    await runWith(setManagingSources, async () => {
      const data = await mansouApi.clearSourceSettings(managedSourceKey);
      setSourceSettings(data);
      setSourceSettingsKey(managedSourceKey);
      setSettingsJson(JSON.stringify(data.values ?? {}, null, 2));
    });
  }

  async function importCookies() {
    await runWith(setManagingSources, async () => {
      const cookies = cookieText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      await mansouApi.importCookies(managedSourceKey, cookieUrl, cookies);
      setCookieText("");
    });
  }

  async function clearCookies() {
    if (!window.confirm(`清空源「${managedSourceKey}」的 Cookie？`)) return;
    await runWith(setManagingSources, async () => {
      await mansouApi.clearCookies(managedSourceKey);
      setCookieText("");
    });
  }

  async function withSourceOperation(operation: SourceOperation, task: () => Promise<void>) {
    setSourceOperation(operation);
    try {
      await runWith(setManagingSources, task);
    } finally {
      setSourceOperation(null);
    }
  }

  function markInstalling(sources: string[], active: boolean) {
    for (const source of sources) {
      const key = source.split("#")[0];
      if (active) installing.current.add(key);
      else installing.current.delete(key);
    }
    setInstallingSources([...installing.current]);
  }

  function updateInstallTask(source: string, patch: Partial<SourceInstallTask>) {
    setInstallTasks((current) =>
      current.map((task) => (task.source === source ? { ...task, ...patch } : task)),
    );
  }

  async function installSource(source: string, afterInstall: () => Promise<void>) {
    if (installing.current.has(source.split("#")[0])) return;
    await runWith(
      () => {},
      async () => {
        const result = await batchSources([source], "install", afterInstall);
        const failure = result.results.find((item) => !item.ok);
        if (failure) throw new Error(failure.error ?? "安装失败");
      },
    );
  }

  async function batchSources(
    sources: string[],
    action: SourceBatchAction,
    afterChange: () => Promise<void>,
  ) {
    const targets = [...new Set(sources)].filter(
      (source) => action !== "install" || !installing.current.has(source.split("#")[0]),
    );
    const unresolved = new Set(targets);
    if (action === "install") {
      markInstalling(targets, true);
      setInstallTasks((current) => [
        ...current.filter((task) => !targets.includes(task.source)),
        ...targets.map(
          (source): SourceInstallTask => ({
            source,
            name:
              availableSources.find((item) => item.installId === source || item.key === source)
                ?.name ?? source,
            stage: "queued",
          }),
        ),
      ]);
    } else setManagingSources(true);
    const receive = async (event: SourceBatchEvent) => {
      if (event.type === "progress" && action === "install")
        updateInstallTask(event.source, { stage: event.stage });
      if (event.type !== "result") return;
      const { source, ok, error } = event.result;
      unresolved.delete(source);
      if (action === "install")
        updateInstallTask(source, { stage: ok ? "succeeded" : "failed", error });
      // 每个成功源立即刷新数量和已安装列表，不等待整批最慢的源。
      if (ok) {
        try {
          await afterChange();
        } catch (error) {
          if (action === "install")
            updateInstallTask(source, {
              refreshError: error instanceof Error ? error.message : String(error),
            });
          else throw error;
        }
      }
      if (
        action === "install" &&
        ![...unresolved].some((pending) => pending.split("#")[0] === source.split("#")[0])
      )
        markInstalling([source], false);
    };
    try {
      const result = targets.length
        ? await mansouApi.streamSourceBatch(targets, action, receive)
        : { results: [] };
      return {
        results: [
          ...result.results,
          ...sources
            .filter((source) => !targets.includes(source))
            .map((source) => ({ source, ok: false, error: "该源正在安装" })),
        ],
      };
    } catch (error) {
      if (action === "install") {
        for (const source of unresolved)
          updateInstallTask(source, {
            stage: "unknown",
            error: "进度连接中断，安装可能仍在继续。请刷新列表确认后再重试。",
          });
        // 断流不代表安装失败；只核对当前列表，不重新发起安装。
        await afterChange().catch(() => {});
      }
      throw error;
    } finally {
      if (action === "install") markInstalling([...unresolved], false);
      else setManagingSources(false);
    }
  }

  async function uninstallSource(source: SourceMetadata, afterUninstall: () => Promise<void>) {
    if (
      !window.confirm(
        `卸载「${source.name}」？源配置、账号和 Cookie 将被清除，下载记录与文件会保留。未完成的下载需要重新安装该源后才能继续。`,
      )
    )
      return;
    await withSourceOperation(
      { kind: "uninstall", sourceKey: source.key, label: `正在卸载「${source.name}」…` },
      async () => {
        await mansouApi.uninstallSource(source.key);
        await afterUninstall();
      },
    );
  }

  async function updateSource(key: string, afterUpdate: () => Promise<void>) {
    await installSource(key, afterUpdate);
  }

  async function refreshInstallStatus(afterChange: () => Promise<void>) {
    await runWith(setManagingSources, async () => {
      await afterChange();
      setInstallTasks((current) => current.map((task) => ({ ...task, refreshError: undefined })));
    });
  }

  async function fetchRepository() {
    const data = await mansouApi.refreshRepository();
    setAvailableSources(data.sources);
    setSourceMetadata(await mansouApi.listSourceMetadata());
  }

  async function refreshRepository() {
    await withSourceOperation(
      { kind: "repository", label: "正在刷新仓库并检查更新…" },
      fetchRepository,
    );
  }

  async function reloadSources(afterReload: () => Promise<void>) {
    await withSourceOperation({ kind: "reload", label: "正在重载已安装源…" }, async () => {
      await mansouApi.reloadSources();
      await afterReload();
    });
  }

  async function setSourceFavorite(source: SourceMetadata, favorite: boolean) {
    await runWith(setManagingSources, async () => {
      const updated = await mansouApi.setSourceFavorite(source.key, favorite);
      setSourceMetadata((current) =>
        current.map((item) => (item.key === source.key ? updated : item)),
      );
    });
  }

  async function setSourceEnabled(
    metadata: SourceMetadata,
    enabled: boolean,
    afterChange: () => Promise<void>,
  ) {
    await withSourceOperation(
      {
        kind: enabled ? "enable" : "disable",
        sourceKey: metadata.key,
        label: `正在${enabled ? "启用" : "禁用"}「${metadata.name}」…`,
      },
      async () => {
        await mansouApi.setSourceEnabled(metadata.key, enabled);
        await afterChange();
      },
    );
  }

  return {
    refreshInstallStatus,
    installTasks,
    clearInstallHistory: () =>
      setInstallTasks((current) =>
        current.filter((task) => !["succeeded", "failed", "unknown"].includes(task.stage)),
      ),
    installingSources,
    batchSources,
    managedSourceKey,
    changeManagedSource,
    availableSources,
    setAvailableSources,
    repositorySaved,
    cookieText,
    cookieUrl,
    managingSources,
    sourceOperation,
    settingsJson,
    sourceSettingsKey,
    sourceMetadata,
    metadataRefreshError,
    sourceSettings,
    sources,
    loadSources,
    loadRepository,
    setCookieText,
    setCookieUrl,
    setSettingsJson,
    changeSourceKey,
    loadSourceSettings,
    saveSourceSettings,
    resetSourceSettings,
    importCookies,
    clearCookies,
    installSource,
    uninstallSource,
    refreshRepository,
    updateSource,
    reloadSources,
    setSourceEnabled,
    setSourceFavorite,
  };
}
