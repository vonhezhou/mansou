import { useEffect, useRef, useState } from "react";
import { mansouApi } from "../api/mansou.js";
import type { RepositorySource, SettingsResponse, Source, SourceMetadata } from "../types.js";

import type { SourceOperation, SourceBatchAction } from "../features/sources/types.js";

type RunWith = (setLoading: (value: boolean) => void, task: () => Promise<void>) => Promise<void>;

export function useSources(
  runWith: RunWith,
  sourceKey: string,
  setSourceKey: (value: string) => void,
  metadataActive = false,
) {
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

  async function installSource(source: string, afterInstall: () => Promise<void>) {
    if (installing.current.has(source.split("#")[0])) return;
    markInstalling([source], true);
    try {
      await runWith(
        () => {},
        async () => {
          await mansouApi.installSource(source);
          await afterInstall();
        },
      );
    } finally {
      markInstalling([source], false);
    }
  }

  async function batchSources(
    sources: string[],
    action: SourceBatchAction,
    afterChange: () => Promise<void>,
  ) {
    const targets =
      action === "install"
        ? sources.filter((source) => !installing.current.has(source.split("#")[0]))
        : sources;
    if (action === "install") markInstalling(targets, true);
    else setManagingSources(true);
    try {
      const result = targets.length
        ? await mansouApi.batchSources(targets, action)
        : { results: [] };
      await afterChange();
      return {
        results: [
          ...result.results,
          ...sources
            .filter((source) => !targets.includes(source))
            .map((source) => ({ source, ok: false, error: "该源正在安装" })),
        ],
      };
    } finally {
      if (action === "install") markInstalling(targets, false);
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
    await withSourceOperation(
      { kind: "update", sourceKey: key, label: "正在更新漫画源…" },
      async () => {
        await mansouApi.installSource(key);
        await afterUpdate();
      },
    );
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
