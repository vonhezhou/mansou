import { useEffect, useState } from "react";
import type { SourceBatchAction, SourceBatchHandler } from "./types.js";

const labels = { install: "安装", enable: "启用", disable: "停用", uninstall: "卸载" };
const pageSize = 50;

export function useSourceSelection(
  ids: string[],
  filter: string,
  busy: boolean,
  actions: SourceBatchAction[],
  onBatch?: SourceBatchHandler,
) {
  const [selected, setSelected] = useState(new Set<string>());
  const [page, setPage] = useState(1);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    setSelected(new Set());
    setPage(1);
    setNotice("");
  }, [filter]);
  const pages = Math.max(1, Math.ceil(ids.length / pageSize));
  const current = Math.min(page, pages);
  const visible = ids.slice((current - 1) * pageSize, current * pageSize);
  const selection = ids.filter((id) => selected.has(id));
  const allOnPage = visible.length > 0 && visible.every((id) => selected.has(id));
  const locked = busy || running;
  function toggle(id: string) {
    setSelected((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  async function batch(action: SourceBatchAction) {
    if (!onBatch || !selection.length || locked) return;
    if (
      action === "uninstall" &&
      !window.confirm(
        `卸载选中的 ${selection.length} 个漫画源？源配置、账号和 Cookie 将被清除，下载记录与文件保留；内置源无法卸载。`,
      )
    )
      return;
    setRunning(true);
    try {
      const { results } = await onBatch(selection, action);
      const succeeded = new Set(results.filter((item) => item.ok).map((item) => item.source));
      setSelected((old) => new Set([...old].filter((id) => !succeeded.has(id))));
      const failures = results.filter((item) => !item.ok);
      setNotice(
        `${labels[action]}成功 ${succeeded.size} 个，失败 ${failures.length} 个${failures.length ? `：${[...new Set(failures.map((item) => item.error ?? "操作失败"))].join("；")}` : ""}`,
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    } finally {
      setRunning(false);
    }
  }
  const controls = onBatch && (
    <>
      <div className="novel-source-batch" aria-label="漫画源批量操作">
        <label className="novel-checkbox">
          <input
            type="checkbox"
            checked={allOnPage}
            disabled={locked || !visible.length}
            onChange={() =>
              setSelected((old) => {
                const next = new Set(old);
                for (const id of visible)
                  if (allOnPage) next.delete(id);
                  else next.add(id);
                return next;
              })
            }
          />
          选择本页
        </label>
        <button
          className="secondary-button"
          disabled={locked || !ids.length || ids.length > 2000}
          onClick={() => setSelected(new Set(ids))}
        >
          选择全部筛选结果（{ids.length}）
        </button>
        <button
          className="quiet-button"
          disabled={locked || !selection.length}
          onClick={() => setSelected(new Set())}
        >
          清空选择
        </button>
        <span role="status">已选 {selection.length} 个</span>
        {actions.map((action) => (
          <button
            key={action}
            className="secondary-button"
            disabled={locked || !selection.length || selection.length > 2000}
            onClick={() => void batch(action)}
          >
            {running ? "处理中…" : `批量${labels[action]}`}
          </button>
        ))}
      </div>
      {ids.length > 2000 && (
        <p className="muted">单次最多操作 2000 个，请缩小筛选范围或分批选择。</p>
      )}
      {notice && <p role="status">{notice}</p>}
      <nav className="novel-source-pagination" aria-label="漫画源分页">
        <button
          className="secondary-button"
          disabled={current === 1}
          onClick={() => setPage(current - 1)}
        >
          上一页
        </button>
        <span>
          {current} / {pages}（共 {ids.length} 个，每页 {pageSize} 个）
        </span>
        <button
          className="secondary-button"
          disabled={current === pages}
          onClick={() => setPage(current + 1)}
        >
          下一页
        </button>
      </nav>
    </>
  );
  return {
    selection,
    controls,
    visible: new Set(onBatch ? visible : ids),
    checkbox: (id: string, name: string) =>
      onBatch && (
        <label className="novel-checkbox novel-source-select">
          <input
            type="checkbox"
            aria-label={`选择 ${name}`}
            checked={selected.has(id)}
            disabled={locked}
            onChange={() => toggle(id)}
          />
          选择此源
        </label>
      ),
  };
}
