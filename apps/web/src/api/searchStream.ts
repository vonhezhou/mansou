export async function readSearchStream(
  response: Response,
  signal: AbortSignal | undefined,
  receive: (line: string) => void,
) {
  if (!response.body || !response.headers.get("content-type")?.includes("application/x-ndjson"))
    throw new Error("搜索响应格式错误，请重试");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    while (true) {
      signal?.throwIfAborted();
      const { done, value } = await reader.read();
      signal?.throwIfAborted();
      pending += decoder.decode(value, { stream: !done });
      let newline: number;
      while ((newline = pending.indexOf("\n")) !== -1) {
        signal?.throwIfAborted();
        receive(pending.slice(0, newline));
        pending = pending.slice(newline + 1);
      }
      if (done) break;
    }
    if (pending.trim()) receive(pending);
  } finally {
    signal?.removeEventListener("abort", cancel);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
