import { afterEach, expect, it, vi } from "vitest";
import { runSearchQueue } from "../src/searchQueue.js";

afterEach(() => {
  vi.useRealTimers();
});

it.each([
  [4, 500],
  [5, 500],
  [4, 250],
  [5, 250],
])(
  "未命中按时扩到 %i 路（间隔 %i ms），命中后收回额外槽位，同站串行并保留覆盖",
  async (maxConcurrency, boostDelayMs) => {
    vi.useFakeTimers();
    const sources = ["a", "a2", "b", "c", "d", "e", "f", "g", "probe"];
    const calls: string[] = [];
    const active = new Set<string>();
    const work = runSearchQueue(
      sources,
      {
        concurrency: 3,
        maxConcurrency,
        boostDelayMs,
        sourceGroup: (key) => key[0],
        deferSource: (key) => key === "probe",
      },
      async (key) => {
        expect(active.has(key[0])).toBe(false);
        active.add(key[0]);
        calls.push(key);
        await new Promise((resolve) => setTimeout(resolve, key === "d" ? 600 : 2000));
        active.delete(key[0]);
        return key === "d";
      },
    );
    await vi.advanceTimersByTimeAsync(boostDelayMs - 1);
    expect(calls).toEqual(["a", "b", "c"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls[3]).toBe("d");
    await vi.advanceTimersByTimeAsync(boostDelayMs);
    expect(calls).toHaveLength(maxConcurrency);
    await vi.advanceTimersByTimeAsync(1999 - 2 * boostDelayMs);
    expect(calls).toHaveLength(maxConcurrency);
    await vi.runAllTimersAsync();
    await work;
    expect(calls.slice().sort()).toEqual(sources.slice().sort());
    expect(calls.at(-1)).toBe("probe");
    expect(vi.getTimerCount()).toBe(0);
  },
);

it("取消后不追加并发或启动排队源", async () => {
  vi.useFakeTimers();
  const controller = new AbortController();
  const calls: string[] = [];
  const work = runSearchQueue(
    [..."abcdef"],
    { concurrency: 3, maxConcurrency: 5, signal: controller.signal },
    async (key) => {
      calls.push(key);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return false;
    },
  );
  controller.abort();
  await vi.runAllTimersAsync();
  await work;
  expect(calls).toEqual(["a", "b", "c"]);
});
