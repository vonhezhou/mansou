import type { FastifyInstance, FastifyRequest } from "fastify";
import type { components } from "@mansou/contracts";
import type { Identity } from "../auth/service.js";

type Results = {
  comic: components["schemas"]["AggregatedSearchItem"];
  novel: components["schemas"]["NovelSearchSource"];
};
type Entry = { json: string; bytes: number; expires: number };
const maxBytes = 8 * 1024 * 1024;
const previewBytes = 512 * 1024;

// 仅复用已结束的单源搜索。预览不代替实时搜索，也不进入质量和进度统计。
export class SearchPreviews {
  private entries = new Map<string, Entry>();
  private bytes = 0;
  private generation = 0;
  constructor(private readonly now = Date.now) {}
  prune() {
    const now = this.now();
    for (const [key, entry] of this.entries) {
      if (entry.expires <= now) this.remove(key);
    }
  }
  clear() {
    this.generation++;
    this.entries.clear();
    this.bytes = 0;
  }
  private remove(key: string) {
    const previous = this.entries.get(key);
    if (previous) {
      this.bytes -= previous.bytes;
      this.entries.delete(key);
    }
  }
  open<K extends keyof Results>(
    identity: Identity | null,
    kind: K,
    keyword: string,
    signal: AbortSignal,
  ) {
    if (!identity || keyword.length > 100) return;
    const scope =
      identity.kind === "session"
        ? identity.session.hash
        : identity.kind === "token"
          ? identity.hash
          : "";
    const generation = this.generation;
    const valid = () => !signal.aborted && generation === this.generation;
    const key = (id: string) => JSON.stringify([identity.kind, scope, kind, keyword, id]);
    return {
      read: (ids: string[]) => {
        if (!valid()) return;
        const items: Results[K][] = [];
        let size = 0;
        for (const id of ids) {
          const k = key(id);
          const entry = this.entries.get(k);
          if (!entry) continue;
          if (entry.expires <= this.now()) {
            this.remove(k);
            continue;
          }
          if (size + entry.bytes > previewBytes) continue;
          size += entry.bytes;
          items.push(JSON.parse(entry.json));
        }
        return items.length ? items : undefined;
      },
      replace: (id: string, value?: Results[K]) => {
        if (!valid()) return;
        const k = key(id);
        this.remove(k);
        if (!value) return;
        const json = JSON.stringify(value);
        const bytes = Buffer.byteLength(json) + Buffer.byteLength(k);
        if (bytes > previewBytes) return;
        while (this.bytes + bytes > maxBytes || this.entries.size >= 512)
          this.remove(this.entries.keys().next().value!);
        this.entries.set(k, { json, bytes, expires: this.now() + 120_000 });
        this.bytes += bytes;
      },
    };
  }
}

export function installPreviews(api: FastifyInstance) {
  const cache = new SearchPreviews();
  // 写入前后均切换代次，避免修改期间的旧搜索在完成后重新填充缓存。
  const invalidate = async (request: FastifyRequest) => {
    if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
    const path = request.routeOptions.url ?? "";
    if (
      /\/(?:sources|source-repository|subscriptions|auth|settings)(?:\/|$)/.test(path) &&
      !path.endsWith("/sources/speed")
    )
      cache.clear();
  };
  api.addHook("preHandler", invalidate);
  api.addHook("onResponse", invalidate);
  const timer = setInterval(() => cache.prune(), 30_000).unref();
  api.addHook("onClose", async () => {
    clearInterval(timer);
    cache.clear();
  });
  return cache;
}
