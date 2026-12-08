import { useState } from "react";
import type { RepositorySource, SourceMetadata } from "../../types.js";
import {
  SourceInstallActivity,
  installStageLabels,
  isInstallFinished,
} from "./SourceInstallActivity.js";
import { useSourceSelection } from "./useSourceSelection.js";
import type { SourceBatchHandler, SourceOperation, SourceInstallTask } from "./types.js";

type SourceRepositoryPanelProps = {
  busy: boolean;
  installingSources?: string[];
  installTasks?: SourceInstallTask[];
  onClearInstallHistory?: () => void;
  onRefreshInstallStatus?: () => void;
  onBatchSources?: SourceBatchHandler;
  operation?: SourceOperation | null;
  availableSources: RepositorySource[];
  sourceMetadata: SourceMetadata[];
  onInstallSource: (source: string) => void;
  onRefreshRepository: () => void;
  onReloadSources: () => void;
};

export function SourceRepositoryPanel(props: SourceRepositoryPanelProps) {
  const [query, setQuery] = useState("");
  const [subscriptionId, setSubscriptionId] = useState("");
  const subscriptions = [
    ...new Map(
      props.availableSources
        .filter((source) => source.subscriptionId)
        .map((source) => [
          source.subscriptionId!,
          source.subscriptionName ?? source.subscriptionId!,
        ]),
    ).entries(),
  ];
  const [onlyUninstalled, setOnlyUninstalled] = useState(false);
  const installedKeys = new Set(props.sourceMetadata.map((source) => source.key));
  const sources = props.availableSources.filter((source) => {
    const matches = [
      source.name,
      source.key,
      source.description,
      source.filename,
      source.fileName,
      source.subscriptionName,
    ].some((value) => value?.toLowerCase().includes(query.trim().toLowerCase()));
    return (
      matches &&
      (!subscriptionId || source.subscriptionId === subscriptionId) &&
      (!onlyUninstalled || !source.key || !installedKeys.has(source.key))
    );
  });
  const identifierOf = (source: RepositorySource) =>
    source.installId ?? source.filename ?? source.fileName ?? source.key ?? source.name;
  const selection = useSourceSelection(
    sources.map(identifierOf),
    JSON.stringify([query, subscriptionId, onlyUninstalled]),
    props.busy,
    ["install"],
    props.onBatchSources,
  );
  return (
    <section className="source-panel repository-panel">
      <div className="repository-heading">
        <div>
          <h3>发现漫画源</h3>
          <p className="muted">
            仓库中有 {props.availableSources.length}{" "}
            个可安装源，支持多选安装，安装期间可继续安装其他源。
          </p>
        </div>
        <div className="source-actions">
          <button
            className="secondary-button"
            onClick={props.onRefreshRepository}
            disabled={props.busy || !!props.installingSources?.length}
          >
            {props.operation?.kind === "repository" ? "检查更新中…" : "刷新仓库 / 检查更新"}
          </button>
          <button
            className="secondary-button"
            onClick={props.onReloadSources}
            disabled={props.busy || !!props.installingSources?.length}
          >
            {props.operation?.kind === "reload" ? "重载中…" : "重载已安装源"}
          </button>
        </div>
      </div>
      <SourceInstallActivity
        tasks={props.installTasks ?? []}
        onRetry={props.onInstallSource}
        onClear={props.onClearInstallHistory}
        onRefresh={props.onRefreshInstallStatus}
      />
      <p className="muted">
        已安装 {props.sourceMetadata.length} 个，已启用{" "}
        {props.sourceMetadata.filter((source) => Boolean(source.enabled)).length} 个。
      </p>
      <div className="repository-filters">
        <label>
          订阅
          <select
            aria-label="筛选订阅"
            value={subscriptionId}
            onChange={(event) => setSubscriptionId(event.target.value)}
          >
            <option value="">全部订阅</option>
            {subscriptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          搜索漫画源
          <input
            type="search"
            placeholder="搜索名称、简介或标识"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="repository-uninstalled-filter">
          <input
            type="checkbox"
            checked={onlyUninstalled}
            onChange={(event) => setOnlyUninstalled(event.target.checked)}
          />
          仅显示未安装
        </label>
        <span className="muted">显示 {sources.length} 个</span>
      </div>
      {selection.controls}
      <div className="repository-source-grid">
        {sources
          .filter((source) => selection.visible.has(identifierOf(source)))
          .map((source) => {
            const identifier = identifierOf(source);
            const task =
              props.installTasks?.find((task) => task.source === identifier) ??
              props.installTasks?.find(
                (task) => task.source.split("#")[0] === source.key && !isInstallFinished(task),
              );
            const installed = !!source.key && installedKeys.has(source.key);
            const installing =
              props.installingSources?.includes((source.key ?? identifier).split("#")[0]) ||
              (props.operation?.kind === "install" && props.operation.sourceKey === identifier);
            return (
              <article key={identifier} className="repository-source-card" aria-busy={installing}>
                {selection.checkbox(identifier, source.name)}
                <div className="repository-card-heading">
                  <span className="source-avatar" aria-hidden="true">
                    {source.name.slice(0, 1)}
                  </span>
                  <div className="source-info">
                    <strong>{source.name}</strong>
                    <span className="muted">{source.originalKey ?? source.key ?? identifier}</span>
                    {source.subscriptionName && (
                      <span className="muted">{source.subscriptionName}</span>
                    )}
                  </div>
                  {installed && <span className="source-enabled">已安装</span>}
                </div>
                <p className="repository-description">
                  {source.description || "仓库暂未提供简介。"}
                </p>
                <span className="repository-filename muted">
                  {source.filename ?? source.fileName ?? ""}
                </span>
                <div className="repository-card-footer">
                  <span className="muted">版本 {source.version ?? "未提供"}</span>
                  <button
                    disabled={props.busy || installing}
                    onClick={() => props.onInstallSource(identifier)}
                  >
                    {installing
                      ? "安装中…"
                      : task?.stage === "failed"
                        ? "重试安装"
                        : installed
                          ? "重新安装"
                          : "安装"}
                  </button>
                </div>
                <span className="repository-card-status" role="status">
                  {task
                    ? `${installStageLabels[task.stage]}${task.error ? `：${task.error}` : ""}`
                    : installing
                      ? "正在安装漫画源…"
                      : ""}
                </span>
              </article>
            );
          })}
      </div>
      {sources.length === 0 && (
        <p className="muted">
          {props.availableSources.length
            ? "没有符合条件的漫画源，请调整搜索或筛选条件。"
            : "仓库暂无漫画源，请刷新仓库。"}
        </p>
      )}
    </section>
  );
}
