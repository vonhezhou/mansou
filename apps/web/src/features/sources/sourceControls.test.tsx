import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { SubscriptionSettings } from "./SubscriptionSettings.js";
import { CurrentSourcePanel } from "./CurrentSourcePanel.js";
import { SourceAccountPanel } from "./SourceAccountPanel.js";
import { SourceSettingsPanel } from "./SourceSettingsPanel.js";
import { InstalledSourcesList } from "./InstalledSourcesList.js";
import { SourceRepositoryPanel } from "./SourceRepositoryPanel.js";
import { mansouApi } from "../../api/mansou.js";
import type { SourceAuth } from "../../types.js";
let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function render(element: ReactElement) {
  await act(async () => root.render(element));
}
async function input(element: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const passwordAuth: SourceAuth = {
  loggedIn: false,
  methods: ["password"],
  cookieFields: [],
  webview: "unavailable",
};

it("漫画源同时支持密码和 Cookie 时可显式切换，切换源取消旧请求", async () => {
  vi.spyOn(mansouApi, "getSourceAuth").mockResolvedValue({
    ...passwordAuth,
    methods: ["password", "cookies"],
    cookieFields: ["remix_userid", "remix_userkey"],
  });
  const pending = deferred<SourceAuth>();
  const login = vi.spyOn(mansouApi, "loginSource").mockReturnValue(pending.promise);
  await render(<SourceAccountPanel sourceKey="one" />);
  await act(async () => {
    const select = container.querySelector("select")!;
    select.value = "cookies";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  const fields = container.querySelectorAll<HTMLInputElement>('input[type="password"]');
  await input(fields[0], "7");
  await input(fields[1], "secret");
  await act(async () =>
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  expect(login).toHaveBeenCalledWith(
    "one",
    { method: "cookies", values: ["7", "secret"] },
    expect.any(AbortSignal),
  );
  const signal = login.mock.calls[0][2]!;
  await render(<SourceAccountPanel sourceKey="two" />);
  expect(signal.aborted).toBe(true);
  await act(async () => pending.resolve({ ...passwordAuth, loggedIn: true }));
  expect(container.textContent).toContain("未登录此源");
});

it("recovers a failed source account load without reloading the page", async () => {
  const response = deferred<SourceAuth>();
  const load = vi
    .spyOn(mansouApi, "getSourceAuth")
    .mockRejectedValueOnce(new Error("账号状态暂不可用"))
    .mockReturnValueOnce(response.promise);
  await render(<SourceAccountPanel sourceKey="one" />);
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("账号状态暂不可用");
  await act(async () => container.querySelector<HTMLButtonElement>("button")!.click());
  expect(load).toHaveBeenCalledTimes(2);
  expect(load).toHaveBeenLastCalledWith("one", expect.any(AbortSignal));
  expect(container.textContent).toContain("正在加载源账号状态");
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector("button")).toBeNull();
  await act(async () => response.resolve(passwordAuth));
  expect(container.textContent).toContain("未登录此源");
  expect(container.querySelector("form")).not.toBeNull();
});

it("blocks duplicate login submissions and lets a failed login recover before logout", async () => {
  vi.spyOn(mansouApi, "getSourceAuth").mockResolvedValue(passwordAuth);
  const response = deferred<SourceAuth>();
  const login = vi
    .spyOn(mansouApi, "loginSource")
    .mockReturnValueOnce(response.promise)
    .mockResolvedValueOnce({ ...passwordAuth, loggedIn: true });
  const logoutResponse = deferred<SourceAuth>();
  const logout = vi.spyOn(mansouApi, "logoutSource").mockReturnValue(logoutResponse.promise);
  await render(<SourceAccountPanel sourceKey="one" />);
  await input(container.querySelector('input[autocomplete="username"]')!, "user");
  await input(container.querySelector('input[type="password"]')!, "secret");
  const form = container.querySelector("form")!;
  const submit = () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await act(async () => {
    submit();
    submit();
  });
  expect(login).toHaveBeenCalledOnce();
  expect(container.textContent).toContain("正在登录此源");
  expect(container.querySelector<HTMLInputElement>('input[type="password"]')!.disabled).toBe(true);
  await act(async () => response.reject(new Error("密码错误")));
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("密码错误");
  expect(container.querySelector<HTMLInputElement>('input[type="password"]')!.disabled).toBe(false);
  await act(async () => {
    submit();
  });
  expect(login).toHaveBeenCalledTimes(2);
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector<HTMLInputElement>('input[type="password"]')!.value).toBe("");
  await act(async () =>
    [...container.querySelectorAll("button")]
      .find((button) => button.textContent === "退出此源")!
      .click(),
  );
  expect(container.textContent).toContain("正在退出此源");
  expect(logout).toHaveBeenCalledWith("one", expect.any(AbortSignal));
  await act(async () => logoutResponse.resolve(passwordAuth));
  expect(container.textContent).toContain("未登录此源");
  expect(container.textContent).not.toContain("正在退出此源");
});
it("installs the exact repository variant from its card and filters sources by name", async () => {
  const install = vi.fn();
  await render(
    <SourceRepositoryPanel
      busy={false}
      sourceMetadata={[]}
      availableSources={[
        { key: "example", name: "普通版", fileName: "example.js" },
        { key: "example", name: "多账号版", fileName: "variant.js" },
      ]}
      onInstallSource={install}
      onRefreshRepository={vi.fn()}
      onReloadSources={vi.fn()}
    />,
  );
  const cards = container.querySelectorAll(".repository-source-card");
  expect(cards).toHaveLength(2);
  await act(async () => cards[1].querySelector<HTMLButtonElement>("button")!.click());
  expect(install).toHaveBeenCalledWith("variant.js");
  await input(container.querySelector('input[type="search"]')!, "多账号");
  expect(container.querySelectorAll(".repository-source-card")).toHaveLength(1);
  expect(container.querySelector(".repository-source-card")?.textContent).toContain("多账号版");
});
it("submits plugin credentials for the selected source and clears secrets after login", async () => {
  const auth = {
    loggedIn: false,
    methods: ["password"] as ["password"],
    cookieFields: [],
    webview: "unavailable" as const,
  };
  vi.spyOn(mansouApi, "getSourceAuth").mockResolvedValue(auth);
  const login = vi.spyOn(mansouApi, "loginSource").mockResolvedValue({ ...auth, loggedIn: true });
  await render(<SourceAccountPanel key="one" sourceKey="one" />);
  await input(container.querySelector('input[autocomplete="username"]')!, "user");
  await input(container.querySelector('input[type="password"]')!, "secret");
  await act(async () =>
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  expect(login).toHaveBeenCalledWith(
    "one",
    {
      method: "password",
      username: "user",
      password: "secret",
    },
    expect.any(AbortSignal),
  );
  expect((container.querySelector('input[type="password"]') as HTMLInputElement).value).toBe("");
  expect(container.textContent).toContain("已登录此源");
  await render(<SourceAccountPanel key="two" sourceKey="two" />);
  expect(
    (container.querySelector('input[autocomplete="username"]') as HTMLInputElement).value,
  ).toBe("");
});
it("renders typed source settings and invokes a callback through its source endpoint", async () => {
  const change = vi.fn();
  const invoke = vi
    .spyOn(mansouApi, "invokeSourceSetting")
    .mockResolvedValue({ schema: {}, values: { label: "updated" }, events: [] });
  await render(
    <SourceSettingsPanel
      sourceKey="one"
      sourceSettingsKey="one"
      busy={false}
      settingsJson={'{"enabled":false}'}
      sourceSettings={{
        schema: {
          enabled: { type: "switch", default: true, title: "启用" },
          region: { type: "select", options: [{ value: 1, text: "区域一" }], default: 1 },
          label: { type: "input", default: "original" },
          refresh: { type: "callback", buttonText: "刷新" },
        },
        values: {},
      }}
      onSettingsJsonChange={change}
      onSaveSourceSettings={vi.fn()}
      onResetSourceSettings={vi.fn()}
    />,
  );
  expect((container.querySelector('input[type="checkbox"]') as HTMLInputElement).checked).toBe(
    false,
  );
  expect((container.querySelector("select") as HTMLSelectElement).value).toBe("1");
  const button = [...container.querySelectorAll("button")].find(
    (button) => button.textContent === "刷新",
  )!;
  await act(async () => button.click());
  expect(invoke).toHaveBeenCalledWith("one", "refresh");
  expect(JSON.parse(change.mock.calls[0][0])).toEqual({ label: "updated", enabled: false });
});

it("blocks disabled-source settings and account requests until the source is enabled", async () => {
  const auth = vi.spyOn(mansouApi, "getSourceAuth").mockResolvedValue(passwordAuth);
  const enable = vi.fn();
  const load = vi.fn();
  const source = { key: "one", name: "One", enabled: false };
  const props = {
    busy: false,
    sourceKey: "one",
    sourceMetadata: [source],
    sourceSettings: null,
    sourceSettingsKey: "",
    settingsJson: "{}",
    cookieUrl: "",
    cookieText: "",
    onSourceChange: vi.fn(),
    onSettingsJsonChange: vi.fn(),
    onCookieUrlChange: vi.fn(),
    onCookieTextChange: vi.fn(),
    onLoadSourceSettings: load,
    onEnableSource: enable,
    onSaveSourceSettings: vi.fn(),
    onResetSourceSettings: vi.fn(),
    onImportCookies: vi.fn(),
    onClearCookies: vi.fn(),
  };
  await render(<CurrentSourcePanel mode="cookies" {...props} />);
  expect(auth).not.toHaveBeenCalled();
  expect(container.textContent).toContain("此源已禁用");
  await act(async () =>
    [...container.querySelectorAll("button")]
      .find((button) => button.textContent === "启用此源")!
      .click(),
  );
  expect(enable).toHaveBeenCalledWith(source);
  await render(
    <CurrentSourcePanel
      mode="cookies"
      {...props}
      sourceMetadata={[{ ...source, enabled: true }]}
    />,
  );
  expect(auth).not.toHaveBeenCalled();
  expect(container.textContent).not.toContain("此源已禁用");
  expect(container.textContent).toContain("Cookie：one");
  await render(
    <CurrentSourcePanel
      {...props}
      mode="settings"
      sourceMetadata={[{ ...source, enabled: true }]}
    />,
  );
  expect(auth).toHaveBeenCalledWith("one", expect.any(AbortSignal));
  expect(container.textContent).not.toContain("Cookie：one");
});

const subscription = {
  id: "default",
  name: "Default",
  url: "https://old.example/index.json",
  cdnBaseUrl: "",
  enabled: true,
  sourceCount: 0,
};
const originalRepository = { subscriptions: [subscription], sources: [] };
async function clickLabel(label: string) {
  const button = [...container.querySelectorAll("button")].find(
    (item) => item.getAttribute("aria-label") === label || item.textContent === label,
  )!;
  await act(async () => button.click());
}

it("edits a stable subscription ID, prevents duplicate saves and preserves the draft on failure", async () => {
  vi.spyOn(mansouApi, "getSourceRepository").mockResolvedValue(originalRepository);
  const response = deferred<typeof originalRepository>();
  const save = vi
    .spyOn(mansouApi, "updateSourceRepository")
    .mockReturnValueOnce(response.promise)
    .mockResolvedValueOnce({
      ...originalRepository,
      subscriptions: [{ ...subscription, url: "https://new.example/index.json" }],
    });
  const saved = vi.fn();
  await render(<SubscriptionSettings busy={false} onSaved={saved} />);
  expect(container.querySelector("form")).toBeNull();
  await clickLabel("编辑Default");
  const url = container.querySelector<HTMLInputElement>('input[type="url"]')!;
  await input(url, "https://new.example/index.json");
  const submit = () =>
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await act(async () => {
    submit();
    submit();
  });
  expect(save).toHaveBeenCalledOnce();
  expect(save).toHaveBeenCalledWith("default", {
    name: "Default",
    url: "https://new.example/index.json",
    cdnBaseUrl: "",
    enabled: true,
  });
  await act(async () => response.reject(new Error("subscription offline")));
  expect(container.querySelector('[role="alert"]')?.textContent).toContain("subscription offline");
  expect(url.value).toBe("https://new.example/index.json");
  expect(saved).not.toHaveBeenCalled();
  await act(async () => {
    submit();
  });
  expect(saved).toHaveBeenCalledWith([]);
  expect(container.querySelector("form")).toBeNull();
});

it("resets defaults after cancelling a draft, keeps other subscriptions and preserves state on failure", async () => {
  vi.spyOn(mansouApi, "getSourceRepository").mockResolvedValue(originalRepository);
  const restored = {
    subscriptions: [
      { ...subscription, url: "https://default.example/index.json" },
      { ...subscription, id: "second", name: "Second" },
    ],
    sources: [],
  };
  const pending = deferred<typeof restored>();
  const reset = vi
    .spyOn(mansouApi, "resetSourceRepository")
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(restored);
  const saved = vi.fn();
  await render(<SubscriptionSettings busy={false} onSaved={saved} />);
  await clickLabel("编辑Default");
  const url = container.querySelector<HTMLInputElement>('input[type="url"]')!;
  await input(url, "invalid draft");
  await clickLabel("取消");
  expect(container.querySelector("dialog")).toBeNull();
  const button = [...container.querySelectorAll("button")].find(
    (item) => item.textContent === "恢复默认订阅",
  )!;
  await act(async () => {
    button.click();
    button.click();
  });
  expect(reset).toHaveBeenCalledOnce();
  expect(button.disabled).toBe(true);
  await act(async () => pending.reject(new Error("default offline")));
  expect(container.textContent).toContain(subscription.url);
  expect(saved).not.toHaveBeenCalled();
  await act(async () => button.click());
  expect(container.textContent).toContain("Second");
  expect(container.textContent).toContain("https://default.example/index.json");
  expect(saved).toHaveBeenCalledWith([]);
});

it("creates and removes an independently identified subscription", async () => {
  vi.spyOn(mansouApi, "getSourceRepository").mockResolvedValue(originalRepository);
  const state = {
    subscriptions: [
      subscription,
      { ...subscription, id: "second", name: "Second", url: "https://second.example/index.json" },
    ],
    sources: [],
  };
  const create = vi.spyOn(mansouApi, "createSourceRepository").mockResolvedValue(state);
  const remove = vi
    .spyOn(mansouApi, "deleteSourceRepository")
    .mockResolvedValue(originalRepository);
  await render(<SubscriptionSettings busy={false} onSaved={vi.fn()} />);
  await clickLabel("添加订阅");
  await input(container.querySelector("form input:not([type])")!, "Second");
  await input(
    container.querySelector('form input[type="url"]')!,
    "https://second.example/index.json",
  );
  await act(async () => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(create).toHaveBeenCalledWith({
    name: "Second",
    url: "https://second.example/index.json",
    cdnBaseUrl: "",
    enabled: true,
  });
  await clickLabel("移除Second");
  expect(remove).toHaveBeenCalledWith("second");
  expect(container.querySelector('[aria-label="编辑Second"]')).toBeNull();
});

it("filters subscriptions and installs the exact entry when original keys and filenames collide", async () => {
  const install = vi.fn();
  await render(
    <SourceRepositoryPanel
      busy={false}
      sourceMetadata={[{ key: "a:same", name: "Same", enabled: true }]}
      availableSources={["a", "b"].map((id) => ({
        key: `${id}:same`,
        originalKey: "same",
        installId: `${id}:same#same.js`,
        subscriptionId: id,
        subscriptionName: `Repo ${id}`,
        name: "Same",
        filename: "same.js",
      }))}
      onInstallSource={install}
      onRefreshRepository={vi.fn()}
      onReloadSources={vi.fn()}
    />,
  );
  const select = container.querySelector<HTMLSelectElement>("select")!;
  await act(async () => {
    select.value = "b";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  const cards = container.querySelectorAll(".repository-source-card");
  expect(cards).toHaveLength(1);
  expect(cards[0].textContent).toContain("Repo b");
  expect(cards[0].textContent).not.toContain("已安装");
  await act(async () => cards[0].querySelector<HTMLButtonElement>("button")!.click());
  expect(install).toHaveBeenCalledWith("b:same#same.js");
});

it("toggles a subscription directly from its card, blocks duplicate requests and retains the previous state on failure", async () => {
  vi.spyOn(mansouApi, "getSourceRepository").mockResolvedValue(originalRepository);
  const pending = deferred<typeof originalRepository>();
  const update = vi
    .spyOn(mansouApi, "updateSourceRepository")
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({
      ...originalRepository,
      subscriptions: [{ ...subscription, enabled: false }],
    });
  await render(<SubscriptionSettings busy={false} onSaved={vi.fn()} />);
  const toggle = container.querySelector<HTMLButtonElement>('button[role="switch"]')!;
  await act(async () => {
    toggle.click();
    toggle.click();
  });
  expect(update).toHaveBeenCalledOnce();
  expect(update).toHaveBeenCalledWith(subscription.id, {
    name: subscription.name,
    url: subscription.url,
    cdnBaseUrl: subscription.cdnBaseUrl,
    enabled: false,
  });
  expect(toggle.getAttribute("aria-busy")).toBe("true");
  await act(async () => pending.reject(new Error("停用失败")));
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  expect(container.querySelector('[role="alert"]')?.textContent).toContain("停用失败");
  await act(async () => toggle.click());
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  expect(container.querySelector("dialog")).toBeNull();
});

it("安装中的源禁用自身及同键版本，其他源仍可安装", async () => {
  const install = vi.fn();
  await render(
    <SourceRepositoryPanel
      busy={false}
      installingSources={["default:a"]}
      availableSources={[
        { key: "default:a", installId: "default:a#a.js", name: "A" },
        { key: "default:a", installId: "default:a#variant.js", name: "A变体" },
        { key: "default:b", installId: "default:b#b.js", name: "B" },
      ]}
      sourceMetadata={[]}
      onInstallSource={install}
      onRefreshRepository={vi.fn()}
      onReloadSources={vi.fn()}
    />,
  );
  const buttons = [
    ...container.querySelectorAll<HTMLButtonElement>(".repository-card-footer button"),
  ];
  expect(buttons.map((button) => button.disabled)).toEqual([true, true, false]);
  await act(async () => buttons[2].click());
  expect(install).toHaveBeenCalledWith("default:b#b.js");
});

it("批量安装区分本页与筛选结果，保留失败选择并在筛选变化时清空", async () => {
  const batch = vi.fn().mockResolvedValue({
    results: [
      { source: "default:0#0.js", ok: true },
      { source: "default:1#1.js", ok: false, error: "下载失败" },
    ],
  });
  await render(
    <SourceRepositoryPanel
      busy={false}
      availableSources={Array.from({ length: 51 }, (_, index) => ({
        key: `default:${index}`,
        installId: `default:${index}#${index}.js`,
        name: `源${index}`,
      }))}
      sourceMetadata={[]}
      onBatchSources={batch}
      onInstallSource={vi.fn()}
      onRefreshRepository={vi.fn()}
      onReloadSources={vi.fn()}
    />,
  );
  expect(container.querySelectorAll(".repository-source-card")).toHaveLength(50);
  const button = (label: string) =>
    [...container.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) => element.textContent === label,
    )!;
  await act(async () => button("选择全部筛选结果（51）").click());
  expect(container.textContent).toContain("已选 51 个");
  await act(async () => button("清空选择").click());
  await act(async () =>
    container.querySelector<HTMLInputElement>('[aria-label="选择 源0"]')!.click(),
  );
  await act(async () =>
    container.querySelector<HTMLInputElement>('[aria-label="选择 源1"]')!.click(),
  );
  await act(async () => button("批量安装").click());
  expect(batch).toHaveBeenCalledWith(["default:0#0.js", "default:1#1.js"], "install");
  expect(container.textContent).toContain("成功 1 个，失败 1 个");
  expect(container.querySelector<HTMLInputElement>('[aria-label="选择 源0"]')!.checked).toBe(false);
  expect(container.querySelector<HTMLInputElement>('[aria-label="选择 源1"]')!.checked).toBe(true);
  await input(container.querySelector<HTMLInputElement>('input[type="search"]')!, "源1");
  expect(container.textContent).toContain("已选 0 个");
});

it("已安装漫画源支持批量启停，卸载确认数量并保留失败项", async () => {
  const batch = vi.fn().mockResolvedValue({
    results: [
      { source: "a", ok: true },
      { source: "builtin:zlibrary", ok: false, error: "内置源可停用" },
    ],
  });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  await render(
    <InstalledSourcesList
      busy={false}
      sourceMetadata={[
        { key: "a", name: "A", enabled: true },
        { key: "builtin:zlibrary", name: "Z", enabled: true, canUninstall: false },
      ]}
      onBatchSources={batch}
      onConfigureSource={vi.fn()}
      onUninstallSource={vi.fn()}
      onUpdateSource={vi.fn()}
      onSetSourceFavorite={vi.fn()}
      onSetSourceEnabled={vi.fn()}
    />,
  );
  const button = (label: string) =>
    [...container.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) => element.textContent === label,
    )!;
  await act(async () => button("选择全部筛选结果（2）").click());
  expect(button("批量启用").disabled).toBe(false);
  expect(button("批量停用").disabled).toBe(false);
  await act(async () => button("批量卸载").click());
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining("2 个漫画源"));
  expect(batch).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  await act(async () => button("批量卸载").click());
  expect(batch).toHaveBeenCalledWith(["a", "builtin:zlibrary"], "uninstall");
  expect(container.querySelector<HTMLInputElement>('[aria-label="选择 A"]')!.checked).toBe(false);
  expect(container.querySelector<HTMLInputElement>('[aria-label="选择 Z"]')!.checked).toBe(true);
  expect(container.textContent).toContain("内置源可停用");
});

it("安装弹窗同步显示完成数、逐源阶段、失败原因和重试，已安装卡片即时更新", async () => {
  const retry = vi.fn();
  await render(
    <SourceRepositoryPanel
      busy={false}
      installingSources={["b"]}
      installTasks={[
        { source: "a", name: "快源", stage: "succeeded" },
        { source: "b", name: "慢源", stage: "downloading" },
        { source: "c", name: "失败源", stage: "failed", error: "下载失败 503" },
      ]}
      availableSources={[
        { key: "a", name: "快源" },
        { key: "b", name: "慢源" },
        { key: "c", name: "失败源" },
      ]}
      sourceMetadata={[{ key: "a", name: "快源", enabled: true }]}
      onInstallSource={retry}
      onRefreshRepository={vi.fn()}
      onReloadSources={vi.fn()}
    />,
  );
  const activity = container.querySelector('[aria-label="漫画源安装进度"]')!;
  expect(activity.textContent).toContain("已完成 2 / 3 个，成功 1 个，失败 1 个");
  expect(activity.textContent).toContain("下载源文件…");
  expect(activity.textContent).toContain("下载失败 503");
  expect(container.textContent).toContain("已安装 1 个，已启用 1 个");
  expect(container.querySelector(".repository-source-card .source-enabled")?.textContent).toBe(
    "已安装",
  );
  expect(container.querySelector<HTMLProgressElement>("progress")!.value).toBe(2);
  await act(async () =>
    [...activity.querySelectorAll<HTMLButtonElement>("button")]
      .find((button) => button.textContent === "重试安装 失败源")!
      .click(),
  );
  expect(retry).toHaveBeenCalledWith("c");
});
