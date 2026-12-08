import type { SourceInstallTask } from "./types.js";

export const installStageLabels: Record<SourceInstallTask["stage"], string> = {
  queued: "等待安装",
  index: "获取源信息…",
  downloading: "下载源文件…",
  waiting: "等待安装…",
  activating: "校验并安装…",
  applying: "正在处理…",
  succeeded: "安装成功",
  failed: "安装失败",
  unknown: "结果待确认",
};
export const isInstallFinished = (task: SourceInstallTask) =>
  ["succeeded", "failed", "unknown"].includes(task.stage);

export function SourceInstallActivity({
  tasks,
  onRetry,
  onClear,
  onRefresh,
}: {
  tasks: SourceInstallTask[];
  onRetry: (source: string) => void;
  onClear?: () => void;
  onRefresh?: () => void;
}) {
  if (!tasks.length) return null;
  const succeeded = tasks.filter((task) => task.stage === "succeeded").length;
  const failed = tasks.filter((task) => task.stage === "failed").length;
  const unknown = tasks.filter((task) => task.stage === "unknown").length;
  const queued = tasks.filter((task) => task.stage === "queued").length;
  const active = tasks.filter((task) => !isInstallFinished(task)).length;
  const complete = succeeded + failed;
  return (
    <section className="source-install-activity" aria-label="漫画源安装进度">
      <div className="source-actions">
        <strong>{active ? "正在安装漫画源" : "漫画源安装结果"}</strong>
        {onClear && (
          <button className="quiet-button" disabled={active === tasks.length} onClick={onClear}>
            清除已结束记录
          </button>
        )}
      </div>
      <p role="status" aria-live="polite">
        已完成 {complete} / {tasks.length} 个，成功 {succeeded} 个，失败 {failed} 个
        {unknown > 0 && `，待确认 ${unknown} 个`}
        {active > 0 && `，进行中 ${active - queued} 个，等待 ${queued} 个`}
      </p>
      {onRefresh && tasks.some((task) => task.stage === "unknown" || task.refreshError) && (
        <button className="secondary-button" onClick={onRefresh}>
          刷新已安装列表
        </button>
      )}
      <progress aria-label="漫画源安装完成数" value={complete} max={tasks.length} />
      <details open={tasks.length <= 8 || failed > 0 || unknown > 0}>
        <summary>查看每个源的进度和结果</summary>
        <ul className="source-install-tasks">
          {tasks.map((task) => (
            <li key={task.source} data-stage={task.stage}>
              <div className="source-install-task-heading">
                <strong>{task.name}</strong>
                <span>{installStageLabels[task.stage]}</span>
              </div>
              {task.error && <p className="alert">{task.error}</p>}
              {task.refreshError && (
                <p className="muted">
                  安装已成功，但列表刷新失败：{task.refreshError}。可稍后刷新列表确认。
                </p>
              )}
              {task.stage === "failed" && (
                <button className="secondary-button" onClick={() => onRetry(task.source)}>
                  重试安装 {task.name}
                </button>
              )}
              {task.stage === "unknown" && (
                <p className="muted">请刷新列表确认，勿重复批量安装。</p>
              )}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
