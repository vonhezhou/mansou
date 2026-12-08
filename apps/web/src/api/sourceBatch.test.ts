import { afterEach, expect, it, vi } from "vitest";
import { streamSourceBatch } from "./sourceBatch.js";
import { setCsrfToken } from "./client.js";

afterEach(() => {
  vi.unstubAllGlobals();
  setCsrfToken("");
});
const encoder = new TextEncoder();
const a = { source: "a", ok: true };
const b = { source: "b", ok: false, error: "下载失败" };
const events = [
  { type: "start", sources: ["a", "b"] },
  { type: "progress", source: "b", stage: "downloading" },
  { type: "result", result: a },
  { type: "result", result: b },
  { type: "complete", results: [a, b] },
];

it("按网络到达顺序交付进度，中文跨分块、心跳和 CSRF 请求保持正确", async () => {
  const bytes = encoder.encode(events.map((event) => JSON.stringify(event)).join("\n\n") + "\n");
  const fetcher = vi.fn(
    async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
            controller.close();
          },
        }),
        { headers: { "content-type": "application/x-ndjson" } },
      ),
  );
  vi.stubGlobal("fetch", fetcher);
  setCsrfToken("csrf-test");
  const received: unknown[] = [];
  expect(
    await streamSourceBatch(["a", "b"], "install", (event) => {
      received.push(event);
    }),
  ).toEqual({ results: [a, b] });
  expect(received).toEqual(events);
  const init = (fetcher.mock.calls[0] as unknown as [unknown, RequestInit])[1];
  expect(new Headers(init.headers).get("x-csrf-token")).toBe("csrf-test");
  expect(new Headers(init.headers).get("accept")).toBe("application/x-ndjson");
});

it("未收到整批完成事件时保留已交付结果并报告断流", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          events
            .slice(0, 3)
            .map((event) => JSON.stringify(event))
            .join("\n"),
          { headers: { "content-type": "application/x-ndjson" } },
        ),
    ),
  );
  const received: unknown[] = [];
  await expect(
    streamSourceBatch(["a", "b"], "install", (event) => {
      received.push(event);
    }),
  ).rejects.toThrow("进度连接中断");
  expect(received).toEqual(events.slice(0, 3));
});

it("整批结束前就把已收到的单源结果交给页面", async () => {
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              stream = controller;
            },
          }),
          { headers: { "content-type": "application/x-ndjson" } },
        ),
    ),
  );
  const received: unknown[] = [];
  const work = streamSourceBatch(["a", "b"], "install", (event) => {
    received.push(event);
  });
  await vi.waitFor(() => expect(stream).toBeDefined());
  stream.enqueue(
    encoder.encode(
      events
        .slice(0, 3)
        .map((event) => JSON.stringify(event))
        .join("\n") + "\n",
    ),
  );
  await vi.waitFor(() => expect(received).toEqual(events.slice(0, 3)));
  stream.enqueue(
    encoder.encode(
      events
        .slice(3)
        .map((event) => JSON.stringify(event))
        .join("\n") + "\n",
    ),
  );
  stream.close();
  expect(await work).toEqual({ results: [a, b] });
});

it("拒绝缺失源结果、重复完成项和未知阶段，不把异常流当成成功", async () => {
  for (const malformed of [
    [...events.slice(0, 3), events[4]],
    [...events.slice(0, 4), { type: "complete", results: [a, a] }],
    [events[0], { type: "progress", source: "a", stage: "made-up" }],
  ]) {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(malformed.map((event) => JSON.stringify(event)).join("\n"), {
            headers: { "content-type": "application/x-ndjson" },
          }),
      ),
    );
    await expect(streamSourceBatch(["a", "b"], "install", () => {})).rejects.toThrow();
  }
});
