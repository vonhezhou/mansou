import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { SourceQualityStatus } from "./SourceQualityStatus.js";
import { mansouApi } from "../../api/mansou.js";
import type { components } from "@mansou/contracts";

const quality: components["schemas"]["SourceQuality"] = {
  score: 10,
  state: "isolated",
  checkedAt: new Date().toISOString(),
  cooldownLevel: 6,
  cooldownUntil: new Date(Date.now() + 604800000).toISOString(),
  operations: [],
};
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
afterEach(() => vi.restoreAllMocks());

it("人工试搜显式发送意图、阻止重复点击，并按服务端快照进入恢复观察", async () => {
  const element = document.createElement("div");
  const root = createRoot(element);
  let finish!: (value: { comics: [] }) => void;
  const search = vi.spyOn(mansouApi, "search").mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  vi.spyOn(mansouApi, "listSourceMetadata").mockResolvedValue([
    { key: "source", name: "测试源", enabled: true, quality: { ...quality, state: "recovering" } },
  ]);
  try {
    await act(async () =>
      root.render(<SourceQualityStatus kind="comic" sourceKey="source" quality={quality} />),
    );
    const input = element.querySelector("input")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
        input,
        "测试",
      );
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const button = element.querySelector("button")!;
    await act(async () => {
      button.click();
      button.click();
    });
    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenCalledWith(
      "source",
      "测试",
      { page: 1 },
      expect.any(AbortSignal),
      "manual",
    );
    expect(button.disabled).toBe(true);
    await act(async () => {
      finish({ comics: [] });
    });
    expect(element.textContent).toContain("恢复观察");
    expect(element.textContent).toContain("至少五分钟后再次成功才恢复");
    expect(element.textContent).toContain("下次允许探测");
  } finally {
    await act(async () => root.unmount());
  }
});

it("失败后刷新退避证据，人工停用时隐藏试搜入口", async () => {
  const element = document.createElement("div");
  const root = createRoot(element);
  vi.spyOn(mansouApi, "search").mockRejectedValue(new Error("源仍不可用"));
  vi.spyOn(mansouApi, "listSourceMetadata").mockResolvedValue([
    { key: "source", name: "测试源", enabled: true, quality: { ...quality, cooldownLevel: 2 } },
  ]);
  try {
    await act(async () =>
      root.render(<SourceQualityStatus kind="comic" sourceKey="source" quality={quality} />),
    );
    const input = element.querySelector("input")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
        input,
        "测试",
      );
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      element.querySelector("button")!.click();
    });
    expect(element.textContent).toContain("源仍不可用");
    expect(element.textContent).toContain("退避等级 2");
    await act(async () =>
      root.render(
        <SourceQualityStatus kind="comic" sourceKey="source" quality={quality} enabled={false} />,
      ),
    );
    expect(element.textContent).toContain("人工停用，不自动探测");
    expect(element.querySelector("button")).toBeNull();
  } finally {
    await act(async () => root.unmount());
  }
});
