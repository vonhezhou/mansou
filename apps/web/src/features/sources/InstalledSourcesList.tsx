import { useSourceSpeed } from "./useSourceSpeed.js";
import { SourceQualityStatus } from "./SourceQualityStatus.js";
import { useState } from "react";
import type { SourceMetadata } from "../../types.js";

import { useSourceSelection } from "./useSourceSelection.js";
import type { SourceBatchHandler, SourceOperation } from "./types.js";
import { SourceHealthStatus } from "./SourceHealthStatus.js";

type InstalledSourcesListProps = {
  busy: boolean;
  installingSources?: string[];
  onBatchSources?: SourceBatchHandler;
  operation?: SourceOperation | null;
  sourceMetadata: SourceMetadata[];
  onConfigureSource: (key: string, mode: "settings" | "cookies" | "account") => void;
  onUninstallSource: (source: SourceMetadata) => void;
  onUpdateSource: (key: string) => void;
  onSetSourceFavorite: (source: SourceMetadata, favorite: boolean) => void;
  onSetSourceEnabled: (source: SourceMetadata, enabled: boolean) => void;
};

export function InstalledSourcesList(props: InstalledSourcesListProps) {
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const sources = props.sourceMetadata
    .filter(
      (source) =>
        (!favoritesOnly || source.favorite) &&
        `${source.name} ${source.key} ${source.subscriptionName ?? ""}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()) &&
        (status === "all" || Boolean(source.enabled) === (status === "enabled")),
    )
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite));
  const speed = useSourceSpeed(
    "comic",
    sources.map((s) => ({
      key: s.key,
      quality: s.quality,
      enabled: !!s.enabled && s.hasSearch !== false,
    })),
    props.busy,
  );
  if (speed.sorted) sources.sort((a, b) => speed.compare(a.key, b.key));
  const selection = useSourceSelection(
    sources.map((source) => source.key),
    JSON.stringify([favoritesOnly, query, status]),
    props.busy,
    ["enable", "disable", "uninstall"],
    props.onBatchSources,
  );
  return (
    <section className="installed-sources">
      <div className="section-heading">
        <h3>已安装源</h3>
        <span className="count-badge">{props.sourceMetadata.length}</span>
      </div>
      <div className="repository-filters">
        <label>
          搜索漫画源
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label>
          启停状态
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">全部状态</option>
            <option value="enabled">已启用</option>
            <option value="disabled">已停用</option>
          </select>
        </label>
      </div>
      <label className="source-favorite-filter">
        <input
          type="checkbox"
          checked={favoritesOnly}
          onChange={(event) => setFavoritesOnly(event.target.checked)}
        />
        仅看收藏（{props.sourceMetadata.filter((source) => source.favorite).length}）
      </label>
      <p className="muted">收藏优先显示，更新和重载会保留收藏。</p>
      {speed.controls(selection.selection)}
      {selection.controls}
      {sources.length > 0 ? (
        <div className="source-list installed-source-grid">
          {sources
            .filter((source) => selection.visible.has(source.key))
            .map((source) => {
              const enabled = source.enabled === true || source.enabled === 1;
              const pending = props.operation?.sourceKey === source.key ? props.operation : null;
              const switching = pending?.kind === "enable" || pending?.kind === "disable";
              return (
                <article key={source.key} aria-busy={!!pending}>
                  {selection.checkbox(source.key, source.name)}
                  <span className="source-avatar" aria-hidden="true">
                    {source.name.slice(0, 1)}
                  </span>
                  <div className="source-info">
                    <strong>{source.name}</strong>
                    <span className="muted">{source.originalKey ?? source.key}</span>
                    {source.subscriptionName && (
                      <span className="muted">{source.subscriptionName}</span>
                    )}
                  </div>
                  <button
                    className="source-switch"
                    role="switch"
                    aria-checked={enabled}
                    aria-busy={switching}
                    aria-label={`${enabled ? "禁用" : "启用"} ${source.name}`}
                    onClick={() => props.onSetSourceEnabled(source, !enabled)}
                    disabled={props.busy || props.installingSources?.includes(source.key)}
                  >
                    <span className={switching ? "loading-spinner" : undefined} />
                  </button>
                  <div className="source-card-meta">
                    <span>
                      版本 <b>{source.version ?? "未提供"}</b>
                    </span>
                    <span role="status" className={enabled ? "source-enabled" : "muted"}>
                      {pending
                        ? pending.kind === "enable"
                          ? "启用中…"
                          : pending.kind === "disable"
                            ? "禁用中…"
                            : pending.kind === "uninstall"
                              ? "卸载中…"
                              : "更新中…"
                        : enabled
                          ? "已启用"
                          : "已禁用"}
                    </span>
                  </div>
                  <SourceHealthStatus health={source.health} />
                  {speed.card(source.key)}
                  <SourceQualityStatus
                    kind="comic"
                    sourceKey={source.key}
                    quality={speed.qualities.get(source.key)}
                    enabled={Boolean(source.enabled)}
                  />
                  <div className="source-actions">
                    <button
                      className="secondary-button"
                      disabled={props.busy || props.installingSources?.includes(source.key)}
                      onClick={() => props.onConfigureSource(source.key, "account")}
                    >
                      账号与登录
                    </button>
                    {source.availableVersion && (
                      <button
                        disabled={props.busy || props.installingSources?.includes(source.key)}
                        onClick={() => props.onUpdateSource(source.key)}
                      >
                        {pending?.kind === "update"
                          ? "更新中…"
                          : `更新至 ${source.availableVersion}`}
                      </button>
                    )}
                    <button
                      className="secondary-button"
                      disabled={props.busy || props.installingSources?.includes(source.key)}
                      onClick={() => props.onConfigureSource(source.key, "settings")}
                    >
                      源设置
                    </button>
                    <button
                      className="secondary-button"
                      disabled={props.busy || props.installingSources?.includes(source.key)}
                      onClick={() => props.onConfigureSource(source.key, "cookies")}
                    >
                      Cookie
                    </button>
                    {source.canUninstall === false ? (
                      <span className="muted">内置源，仅可禁用</span>
                    ) : (
                      <button
                        className="danger-subtle"
                        disabled={props.busy || props.installingSources?.includes(source.key)}
                        onClick={() => props.onUninstallSource(source)}
                      >
                        {pending?.kind === "uninstall" ? "卸载中…" : "卸载"}
                      </button>
                    )}
                    <button
                      className="secondary-button"
                      aria-label={`${source.favorite ? "取消收藏" : "收藏"} ${source.name}`}
                      aria-pressed={!!source.favorite}
                      disabled={props.busy || props.installingSources?.includes(source.key)}
                      onClick={() => props.onSetSourceFavorite(source, !source.favorite)}
                    >
                      {source.favorite ? "★ 已收藏" : "☆ 收藏"}
                    </button>
                  </div>
                </article>
              );
            })}
        </div>
      ) : (
        <p className="muted">{favoritesOnly ? "暂无收藏的漫画源。" : "暂无已安装源。"}</p>
      )}
    </section>
  );
}
