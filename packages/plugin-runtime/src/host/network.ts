import { Agent, ProxyAgent } from "undici";
import type { RuntimeOptions } from "../options.js";

function normalizeProxyUrl(proxy: string) {
  if (!proxy) return "";
  const url = new URL(proxy);
  if (
    url.protocol === "https:" &&
    (url.hostname === "127.0.0.1" || url.hostname === "localhost" || url.hostname === "::1")
  ) {
    url.protocol = "http:";
  }
  return url.toString();
}

export function createNetwork(config: Pick<RuntimeOptions, "proxy" | "noProxy">) {
  const lifetime = new AbortController();
  const proxyUrl = normalizeProxyUrl(config.proxy);
  // 让试搜建立的连接短期可复用，服务端仍可提前关闭。
  const options = { keepAliveTimeout: 30000, keepAliveMaxTimeout: 60000 };
  const direct = new Agent(options);
  const proxyDispatcher = proxyUrl ? new ProxyAgent({ uri: proxyUrl, ...options }) : undefined;

  function noProxyRules() {
    return config.noProxy
      .split(",")
      .map((rule) => rule.trim())
      .filter(Boolean);
  }

  function shouldBypassProxy(input: string | URL | Request) {
    if (!proxyDispatcher) return true;
    const url = input instanceof Request ? new URL(input.url) : new URL(input.toString());
    const hostname = url.hostname.toLowerCase();
    return noProxyRules().some((rule) => {
      const normalized = rule.toLowerCase();
      if (normalized === "*") return true;
      if (normalized.startsWith(".")) return hostname.endsWith(normalized);
      return hostname === normalized || hostname.endsWith(`.${normalized}`);
    });
  }

  function fetchWithProxy(input: string | URL | Request, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set("accept-encoding", "identity");
    return fetch(input, {
      ...init,
      headers,
      signal: init.signal ? AbortSignal.any([init.signal, lifetime.signal]) : lifetime.signal,
      dispatcher: shouldBypassProxy(input) ? direct : proxyDispatcher,
    } as RequestInit & { dispatcher?: Agent | ProxyAgent });
  }

  function getProxyUrl() {
    return proxyUrl || null;
  }

  function getNoProxyRules() {
    return noProxyRules();
  }

  return {
    fetch: fetchWithProxy,
    getProxyUrl,
    getNoProxyRules,
    close: async () => {
      lifetime.abort();
      await Promise.all([direct.destroy(), proxyDispatcher?.destroy()]);
    },
  };
}
