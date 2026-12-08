import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useSources } from "./useSources.js";
import { mansouApi } from "../api/mansou.js";

let state: ReturnType<typeof useSources>;
let root: Root;
let container: HTMLDivElement;
const changeSource = vi.fn();
const installed = [{ key: "mock", name: "Mock", hasSearch: true }];
const metadata = [{ key: "mock", name: "Mock", enabled: true }];
const repository = [{ key: "example", name: "示例源", fileName: "example.js" }];

function Harness({ active = false, sourceKey = "" }: { active?: boolean; sourceKey?: string }) {
  state = useSources(async (_, task) => task(), sourceKey, changeSource, active);
  return null;
}

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  vi.spyOn(mansouApi, "listInstalledSources").mockResolvedValue(installed);
  vi.spyOn(mansouApi, "listSourceMetadata").mockResolvedValue(metadata);
  vi.spyOn(mansouApi, "listAvailableSources").mockResolvedValue([]);
  vi.spyOn(mansouApi, "refreshRepository").mockResolvedValue({ sources: repository });
  await act(async () => root.render(<Harness />));
});

it("进入源管理时刷新近期状态，离开后停止刷新并丢弃旧响应", async () => {
  vi.useFakeTimers();
  try {
    await act(async () => root.render(<Harness active />));
    expect(mansouApi.listSourceMetadata).toHaveBeenCalledTimes(1);
    await act(async () => vi.advanceTimersByTimeAsync(30_000));
    expect(mansouApi.listSourceMetadata).toHaveBeenCalledTimes(2);
    const pending = deferred<typeof metadata>();
    vi.mocked(mansouApi.listSourceMetadata).mockReturnValueOnce(pending.promise);
    await act(async () => vi.advanceTimersByTimeAsync(30_000));
    await act(async () => root.render(<Harness />));
    await act(async () => pending.resolve([{ key: "stale", name: "过期源", enabled: true }]));
    expect(state.sourceMetadata).toEqual(metadata);
    await act(async () => vi.advanceTimersByTimeAsync(60_000));
    expect(mansouApi.listSourceMetadata).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
  }
});

it("状态刷新失败时保留记录并提示，后续成功可恢复", async () => {
  vi.useFakeTimers();
  try {
    await act(async () => root.render(<Harness active />));
    vi.mocked(mansouApi.listSourceMetadata).mockRejectedValueOnce(new Error("offline"));
    await act(async () => vi.advanceTimersByTimeAsync(30_000));
    expect(state.sourceMetadata).toEqual(metadata);
    expect(state.metadataRefreshError).toBe(true);
    await act(async () => vi.advanceTimersByTimeAsync(30_000));
    expect(state.metadataRefreshError).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("fetches the repository on first use and rechecks installed versions after refreshing", async () => {
  vi.mocked(mansouApi.listSourceMetadata)
    .mockResolvedValueOnce(metadata)
    .mockResolvedValueOnce([{ ...metadata[0], availableVersion: "1.1.0" }]);
  await act(async () => {
    await state.loadSources();
    await state.loadRepository();
  });
  expect(mansouApi.refreshRepository).toHaveBeenCalledOnce();
  expect(state.availableSources).toEqual(repository);
  expect(state.sourceMetadata[0].availableVersion).toBe("1.1.0");
  expect(changeSource).toHaveBeenCalledWith("mock");
});

it("uses the cached repository without requiring network access", async () => {
  vi.mocked(mansouApi.listAvailableSources).mockResolvedValue(repository);
  await act(async () => {
    await state.loadSources();
    await state.loadRepository();
  });
  expect(mansouApi.refreshRepository).not.toHaveBeenCalled();
  expect(state.availableSources).toEqual(repository);
});

it("preserves installed sources if the initial repository fetch fails", async () => {
  vi.mocked(mansouApi.refreshRepository).mockRejectedValue(new Error("仓库不可达"));
  await act(async () => {
    await expect(state.loadSources()).resolves.toEqual(installed);
    await expect(state.loadRepository()).rejects.toThrow("仓库不可达");
  });
  expect(state.sources).toEqual(installed);
  expect(state.sourceMetadata).toEqual(metadata);
});

it("keeps the source operation visible until both mutation and source refresh finish", async () => {
  const response = deferred<void>();
  const refresh = deferred<void>();
  vi.spyOn(mansouApi, "setSourceEnabled").mockReturnValue(response.promise);
  const afterChange = vi.fn(() => refresh.promise);
  let enabling: Promise<void>;
  await act(async () => {
    enabling = state.setSourceEnabled(metadata[0], true, afterChange);
  });
  expect(state.sourceOperation).toMatchObject({ kind: "enable", sourceKey: "mock" });
  await act(async () => response.resolve());
  expect(afterChange).toHaveBeenCalledOnce();
  expect(state.sourceOperation?.kind).toBe("enable");
  await act(async () => {
    refresh.resolve();
    await enabling;
  });
  expect(state.sourceOperation).toBeNull();
});

it("clears the source operation when installation fails", async () => {
  vi.spyOn(mansouApi, "streamSourceBatch").mockImplementation(async (sources, _action, onEvent) => {
    const result = { source: sources[0], ok: false, error: "安装失败" };
    await onEvent({ type: "result", result });
    return { results: [result] };
  });
  const afterInstall = vi.fn();
  await act(async () => {
    await expect(state.installSource("example.js", afterInstall)).rejects.toThrow("安装失败");
  });
  expect(afterInstall).not.toHaveBeenCalled();
  expect(state.sourceOperation).toBeNull();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

it("clears a stale selected source when the last enabled source is removed", async () => {
  vi.mocked(mansouApi.listInstalledSources).mockResolvedValue([]);
  vi.mocked(mansouApi.listAvailableSources).mockResolvedValue(repository);
  await act(async () => state.loadSources());
  expect(changeSource).toHaveBeenCalledWith("");
});

it("requires confirmation before uninstalling and only refreshes after success", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  const uninstall = vi.spyOn(mansouApi, "uninstallSource").mockResolvedValue({ ok: true });
  const refresh = vi.fn().mockResolvedValue(undefined);
  await act(async () => state.uninstallSource(metadata[0], refresh));
  expect(uninstall).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  await act(async () => state.uninstallSource(metadata[0], refresh));
  expect(uninstall).toHaveBeenCalledWith("mock");
  expect(refresh).toHaveBeenCalledOnce();
  uninstall.mockRejectedValue(new Error("下载进行中"));
  await act(async () => {
    await expect(state.uninstallSource(metadata[0], refresh)).rejects.toThrow("下载进行中");
  });
  expect(refresh).toHaveBeenCalledOnce();
  expect(state.sourceOperation).toBeNull();
});

it("keeps the configuration source separate from the search source and loads its settings", async () => {
  vi.mocked(mansouApi.listSourceMetadata).mockResolvedValue([
    ...metadata,
    { key: "disabled", name: "Disabled", enabled: false },
  ]);
  const settings = vi
    .spyOn(mansouApi, "getSourceSettings")
    .mockResolvedValue({ schema: {}, values: {} });
  await act(async () => state.loadSources());
  await act(async () => state.changeManagedSource("disabled"));
  await act(async () => state.changeSourceKey("mock"));
  expect(state.managedSourceKey).toBe("disabled");
  await act(async () => state.loadSourceSettings());
  expect(settings).toHaveBeenCalledWith("disabled");
  expect(state.sourceSettingsKey).toBe("disabled");
});

it("falls back to a searchable source and preserves a still-available saved selection", async () => {
  const sources = [
    { key: "details-only", name: "Details", hasSearch: false },
    { key: "first", name: "First", hasSearch: true },
    { key: "saved", name: "Saved", hasSearch: true },
  ];
  vi.mocked(mansouApi.listInstalledSources).mockResolvedValue(sources);
  vi.mocked(mansouApi.listAvailableSources).mockResolvedValue(repository);
  await act(async () => state.loadSources());
  expect(changeSource).toHaveBeenLastCalledWith("first");
  changeSource.mockClear();
  await act(async () => root.render(<Harness sourceKey="saved" />));
  await act(async () => state.loadSources());
  expect(changeSource).not.toHaveBeenCalled();
});

it("shows subscription names for identical source names and refreshes them after subscription changes", async () => {
  const installedSources = ["a", "b"].map((id) => ({
    key: `${id}:shared`,
    name: "Same",
    hasSearch: true,
  }));
  vi.mocked(mansouApi.listInstalledSources).mockResolvedValue(installedSources);
  vi.mocked(mansouApi.listSourceMetadata).mockResolvedValue(
    installedSources.map((source, index) => ({
      ...source,
      enabled: true,
      subscriptionId: `repo-${index + 1}`,
      subscriptionName: `Repo ${index + 1}`,
    })),
  );
  vi.mocked(mansouApi.listAvailableSources).mockResolvedValue(repository);
  await act(async () => {
    await state.loadSources();
  });
  expect(state.sources.map((source) => source.name)).toEqual(["Same · Repo 1", "Same · Repo 2"]);
  vi.mocked(mansouApi.listSourceMetadata).mockResolvedValue(
    installedSources.map((source, index) => ({
      ...source,
      enabled: true,
      subscriptionId: `repo-${index + 1}`,
      subscriptionName: "Renamed",
    })),
  );
  await act(async () => state.repositorySaved(repository));
  expect(state.sources.map((source) => source.name)).toEqual(["Same · Renamed", "Same · Renamed"]);
});

it("keeps distinct source names free of import or subscription labels", async () => {
  const sources = [
    { key: "local", name: "包子漫画", hasSearch: true },
    { key: "repo:remote", name: "MangaDex", hasSearch: true },
  ];
  vi.mocked(mansouApi.listInstalledSources).mockResolvedValue(sources);
  vi.mocked(mansouApi.listSourceMetadata).mockResolvedValue([
    { ...sources[0], enabled: true, subscriptionName: "本地导入" },
    { ...sources[1], enabled: true, subscriptionId: "repo", subscriptionName: "默认订阅" },
  ]);
  vi.mocked(mansouApi.listAvailableSources).mockResolvedValue(repository);
  await act(async () => {
    await state.loadSources();
  });
  expect(state.sources.map(({ name }) => name)).toEqual(["包子漫画", "MangaDex"]);
  expect(state.sources.map(({ key }) => key)).toEqual(["local", "repo:remote"]);
});

it("distinguishes same-name unassociated scripts by key rather than calling them local comics", async () => {
  const sources = ["one", "two"].map((key) => ({ key, name: "同名源", hasSearch: true }));
  vi.mocked(mansouApi.listInstalledSources).mockResolvedValue(sources);
  vi.mocked(mansouApi.listSourceMetadata).mockResolvedValue(
    sources.map((source) => ({ ...source, enabled: true, subscriptionName: "本地导入" })),
  );
  vi.mocked(mansouApi.listAvailableSources).mockResolvedValue(repository);
  await act(async () => {
    await state.loadSources();
  });
  expect(state.sources.map(({ name }) => name)).toEqual(["同名源 · one", "同名源 · two"]);
});

it("并行安装不同源，只对同一个源去重，完成一个不会清除另一个的状态", async () => {
  const a = deferred<void>();
  const b = deferred<void>();
  const install = vi
    .spyOn(mansouApi, "streamSourceBatch")
    .mockImplementation(async (sources, _action, onEvent) => {
      await (sources[0].startsWith("default:a") ? a.promise : b.promise);
      const result = { source: sources[0], ok: true };
      await onEvent({ type: "result", result });
      return { results: [result] };
    });
  const refresh = vi.fn().mockResolvedValue(undefined);
  let first!: Promise<void>;
  let second!: Promise<void>;
  await act(async () => {
    first = state.installSource("default:a#a.js", refresh);
    second = state.installSource("default:b#b.js", refresh);
    await state.installSource("default:a#a.js", refresh);
  });
  expect(install).toHaveBeenCalledTimes(2);
  expect(state.installingSources).toEqual(["default:a", "default:b"]);
  expect(state.managingSources).toBe(false);
  await act(async () => {
    b.resolve();
    await second;
  });
  expect(state.installingSources).toEqual(["default:a"]);
  await act(async () => {
    a.resolve();
    await first;
  });
  expect(state.installingSources).toEqual([]);
  expect(refresh).toHaveBeenCalledTimes(2);
});

it("并发安装触发的旧刷新不能覆盖较新源列表或调用方的聚合候选", async () => {
  const old = deferred<typeof installed>();
  vi.mocked(mansouApi.listInstalledSources)
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce([...installed, { key: "new", name: "New", hasSearch: true }]);
  let first!: Promise<unknown>;
  await act(async () => {
    first = state.loadSources();
  });
  await act(async () => {
    await state.loadSources();
  });
  await act(async () => {
    old.resolve(installed);
    expect(await first).toEqual([...installed, { key: "new", name: "New", hasSearch: true }]);
  });
  expect(state.sources.map((source) => source.key)).toEqual(["mock", "new"]);
});

it("整批未结束前就显示逐源阶段、完成结果并刷新数量，成功和失败状态保留", async () => {
  const done = deferred<{ results: Array<{ source: string; ok: boolean; error?: string }> }>();
  let emit!: Parameters<typeof mansouApi.streamSourceBatch>[2];
  vi.spyOn(mansouApi, "streamSourceBatch").mockImplementation((_sources, _action, receive) => {
    emit = receive;
    return done.promise;
  });
  await act(async () =>
    state.setAvailableSources([
      { key: "default:a", installId: "default:a#a.js", name: "快源" },
      { key: "default:b", installId: "default:b#b.js", name: "慢源" },
    ]),
  );
  const refresh = vi.fn().mockResolvedValue(undefined);
  let batch!: Promise<unknown>;
  await act(async () => {
    batch = state.batchSources(["default:a#a.js", "default:b#b.js"], "install", refresh);
  });
  expect(state.installTasks.map((task) => task.stage)).toEqual(["queued", "queued"]);
  await act(async () => {
    await emit({ type: "progress", source: "default:b#b.js", stage: "downloading" });
    await emit({ type: "result", result: { source: "default:a#a.js", ok: true } });
  });
  expect(state.installTasks.map((task) => [task.name, task.stage])).toEqual([
    ["快源", "succeeded"],
    ["慢源", "downloading"],
  ]);
  expect(state.installingSources).toEqual(["default:b"]);
  expect(refresh).toHaveBeenCalledOnce();
  await act(async () => {
    await emit({
      type: "result",
      result: { source: "default:b#b.js", ok: false, error: "下载失败" },
    });
    done.resolve({
      results: [
        { source: "default:a#a.js", ok: true },
        { source: "default:b#b.js", ok: false, error: "下载失败" },
      ],
    });
    await batch;
  });
  expect(state.installingSources).toEqual([]);
  expect(state.installTasks[1]).toMatchObject({ stage: "failed", error: "下载失败" });
  expect(state.installTasks[0].stage).toBe("succeeded");
});

it("断流保留已完成结果，只将未返回结果的源标为待确认并核对列表", async () => {
  vi.spyOn(mansouApi, "streamSourceBatch").mockImplementation(async (sources, _action, receive) => {
    await receive({ type: "result", result: { source: sources[0], ok: true } });
    throw new Error("进度连接中断");
  });
  const refresh = vi.fn().mockResolvedValue(undefined);
  await act(async () => {
    await expect(state.batchSources(["a", "b"], "install", refresh)).rejects.toThrow("连接中断");
  });
  expect(state.installTasks.map((task) => task.stage)).toEqual(["succeeded", "unknown"]);
  expect(state.installingSources).toEqual([]);
  expect(refresh).toHaveBeenCalledTimes(2);
});

it("列表刷新失败不把已经成功的安装标记为失败", async () => {
  vi.spyOn(mansouApi, "streamSourceBatch").mockImplementation(async (sources, _action, receive) => {
    const result = { source: sources[0], ok: true };
    await receive({ type: "result", result });
    return { results: [result] };
  });
  await act(async () => {
    await state.batchSources(["a"], "install", async () => {
      throw new Error("列表暂不可用");
    });
  });
  expect(state.installTasks[0]).toMatchObject({ stage: "succeeded", refreshError: "列表暂不可用" });
  expect(state.installingSources).toEqual([]);
});

it("同键的另一个脚本版本失败时，不提前解除仍在安装源的锁定", async () => {
  const done = deferred<{ results: Array<{ source: string; ok: boolean; error?: string }> }>();
  let receive!: Parameters<typeof mansouApi.streamSourceBatch>[2];
  vi.spyOn(mansouApi, "streamSourceBatch").mockImplementation((_sources, _action, onEvent) => {
    receive = onEvent;
    return done.promise;
  });
  const refresh = vi.fn().mockResolvedValue(undefined);
  let work!: Promise<unknown>;
  await act(async () => {
    work = state.batchSources(["a#one", "a#two"], "install", refresh);
  });
  const rejected = { source: "a#two", ok: false, error: "另一个版本正在安装" };
  await act(async () => {
    await receive({ type: "result", result: rejected });
  });
  expect(state.installingSources).toEqual(["a"]);
  await act(async () => {
    await receive({ type: "result", result: { source: "a#one", ok: true } });
    done.resolve({ results: [{ source: "a#one", ok: true }, rejected] });
    await work;
  });
  expect(state.installingSources).toEqual([]);
});
