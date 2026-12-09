import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { McpPanel } from "./McpPanel.js";

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  Reflect.deleteProperty(document, "execCommand");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function render(authMode: "none" | "required") {
  await act(async () => root.render(<McpPanel authMode={authMode} />));
}
async function click(name: string) {
  const button = [...container.querySelectorAll("button")].find(
    (button) => button.textContent === name,
  )!;
  await act(async () => button.click());
}
function config() {
  return container.querySelector("textarea")!;
}
async function fill(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

it("免登录配置使用当前站点地址且不包含认证头，复制完整 CC Switch JSON", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  await render("none");
  expect(JSON.parse(config().value)).toEqual({
    mcpServers: { mansou: { type: "http", url: `${window.location.origin}/mcp` } },
  });
  await click("复制 CC Switch 配置");
  expect(writeText).toHaveBeenCalledWith(config().value);
  expect(container.querySelector('[role="status"]')?.textContent).toContain("配置已复制");
});

it("HTTP 无 Clipboard API 时使用传统复制，失败保留选区并如实提示", async () => {
  vi.stubGlobal("navigator", {});
  const copy = vi.fn().mockReturnValue(true);
  Object.defineProperty(document, "execCommand", { configurable: true, value: copy });
  await render("none");
  await click("复制 CC Switch 配置");
  expect(copy).toHaveBeenCalledWith("copy");
  expect(container.querySelector('[role="status"]')?.textContent).toContain("配置已复制");
  copy.mockReturnValue(false);
  await click("复制 CC Switch 配置");
  expect(container.querySelector('[role="status"]')).toBeNull();
  expect(container.querySelector('[role="alert"]')?.textContent).toContain("自动复制失败");
  expect(document.activeElement).toBe(config());
  expect(config().selectionEnd - config().selectionStart).toBe(config().value.length);
});

it("现代剪贴板权限拒绝后仍尝试传统复制", async () => {
  vi.stubGlobal("navigator", {
    clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
  });
  const copy = vi.fn().mockReturnValue(true);
  Object.defineProperty(document, "execCommand", { configurable: true, value: copy });
  await render("none");
  await click("复制 CC Switch 配置");
  expect(copy).toHaveBeenCalledWith("copy");
  expect(container.querySelector('[role="status"]')?.textContent).toContain("配置已复制");
});

it("登录模式复用 Token 创建，关闭明文或离开后清空配置且不持久化 Token", async () => {
  const store = vi.spyOn(Storage.prototype, "setItem");
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const fetcher = vi.fn(
    async (_url: RequestInfo | URL, init?: RequestInit) =>
      new Response(
        JSON.stringify(init?.method === "POST" ? { token: "private-mcp-token", entry: {} } : []),
        { headers: { "content-type": "application/json" } },
      ),
  );
  vi.stubGlobal("fetch", fetcher);
  await render("required");
  expect(config().value).toBe("");
  expect(
    [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "复制 CC Switch 配置",
    )?.disabled,
  ).toBe(true);
  await click("创建与管理 Token");
  await fill(container.querySelector<HTMLInputElement>(".mcp-token-management form input")!, "MCP");
  await act(async () => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(fetcher.mock.calls.find((call) => call[1]?.method === "POST")?.[1]?.body).toContain(
    '"name":"MCP"',
  );
  expect(JSON.parse(config().value).mcpServers.mansou.headers.Authorization).toBe(
    "Bearer private-mcp-token",
  );
  await click("复制 CC Switch 配置");
  expect(writeText).toHaveBeenCalledWith(config().value);
  await click("已保存，关闭");
  expect(config().value).toBe("");
  await fill(
    container.querySelector<HTMLInputElement>('input[type="password"]')!,
    "existing-token",
  );
  expect(JSON.parse(config().value).mcpServers.mansou.headers.Authorization).toBe(
    "Bearer existing-token",
  );
  await act(async () => root.render(null));
  await render("required");
  expect(config().value).toBe("");
  expect(container.querySelector<HTMLInputElement>('input[type="password"]')?.value).toBe("");
  expect(store).not.toHaveBeenCalled();
});
