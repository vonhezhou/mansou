import { useState, useEffect, useRef } from "react";
import type { components } from "@mansou/contracts";
import { api } from "../../api/client.js";
import { measureSources, type Measurement } from "../../api/sourceSpeed.js";

type Settings = components["schemas"]["SourceSpeedSettings"];
type Quality = components["schemas"]["SourceQuality"];
type Row = { key: string; enabled: boolean; quality?: Quality };
const labels = { hit: "命中", empty: "空结果", failed: "失败", skipped: "跳过" };

export function speedInfo(quality?: Quality) {
  const stats = quality?.operations.find((op) => op.operation === "search");
  const duration = stats?.meanMs ?? 0;
  const abnormal =
    stats &&
    (duration > 10000 ||
      stats.consecutiveFailures >= 2 ||
      (stats.consecutiveFailures > 0 && stats.lastError === "timeout"));
  const tier = abnormal
    ? "异常"
    : !stats?.successCount
      ? "暂无成功样本"
      : duration < 1000
        ? "极速"
        : duration < 2000
          ? "快速"
          : duration < 5000
            ? "普通"
            : "缓慢";
  const usable = !!stats?.nonemptyCount && !abnormal;
  return {
    tier,
    duration: stats?.successCount ? duration : undefined,
    rank: usable ? duration : Infinity,
    usable,
  };
}

function AutoSpeed() {
  const [settings, set] = useState<Settings>();
  const [pending, wait] = useState(false);
  const [error, report] = useState("");
  async function load(enabled?: boolean) {
    wait(true);
    report("");
    try {
      set(
        await api<Settings>(
          "/settings/source-speed",
          enabled === undefined ? {} : { method: "PUT", body: JSON.stringify({ enabled }) },
        ),
      );
    } catch (error) {
      report(error instanceof Error ? error.message : "设置加载失败");
    } finally {
      wait(false);
    }
  }
  return (
    <details
      onToggle={(event) => {
        if (event.currentTarget.open) void load();
      }}
    >
      <summary>自动测速（漫画与小说共用）</summary>
      {settings && (
        <label className="novel-checkbox">
          <input
            type="checkbox"
            disabled={pending}
            checked={settings.enabled}
            onChange={(event) => void load(event.target.checked)}
          />
          开启自动测速 · 今日已用 {settings.used}/{settings.dailyLimit}
          {settings.active ? " · 正在测速" : ""}
        </label>
      )}
      <p className="muted">
        默认关闭。开启后空闲时试搜新增源，服务端凌晨 2–6 时补测近 7 天无样本的源。每 5
        分钟最多一个，按 UTC 日计数。
      </p>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}

export function useSourceSpeed(kind: "comic" | "novel", rows: Row[], busy: boolean) {
  const [keyword, change] = useState(kind === "comic" ? "海贼王" : "凡人修仙传");
  const [results, update] = useState(new Map<string, Measurement>());
  const [snapshots, save] = useState(new Map<string, Quality>());
  const [active, mark] = useState(new Set<string>());
  const [total, count] = useState(0);
  const [message, report] = useState("");
  const [testing, setTesting] = useState(false);
  const [sorted, sort] = useState(false);
  const [frozen, setFrozen] = useState(new Map<string, number>());
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const qualities = new Map(
    rows.map((row) => {
      const latest = snapshots.get(row.key);
      return [
        row.key,
        latest && (!row.quality || latest.checkedAt >= row.quality.checkedAt)
          ? latest
          : row.quality,
      ] as const;
    }),
  );
  const info = new Map(rows.map((row) => [row.key, speedInfo(qualities.get(row.key))]));
  function compare(a: string, b: string) {
    if (testing) return (frozen.get(a) ?? Infinity) - (frozen.get(b) ?? Infinity) || 0;
    return (info.get(a)?.rank ?? Infinity) - (info.get(b)?.rank ?? Infinity) || 0;
  }
  const enabled = new Set(
    rows
      .filter(
        (row) =>
          row.enabled && !["isolated", "recovering"].includes(qualities.get(row.key)?.state ?? ""),
      )
      .map((row) => row.key),
  );
  const locked = busy || testing || !keyword.trim();
  async function run(keys: string[]) {
    if (locked || controller.current || !keys.length) return;
    const request = (controller.current = new AbortController());
    if (sorted) setFrozen(new Map([...info].map(([key, value]) => [key, value.rank])));
    setTesting(true);
    count(keys.length);
    update(new Map());
    report("");
    try {
      await measureSources(kind, keys, keyword.trim(), request.signal, (event) => {
        mark((old) => {
          const next = new Set(old);
          if (event.type === "running") next.add(event.sourceKey);
          else next.delete(event.sourceKey);
          return next;
        });
        if (event.type === "result" && event.quality)
          save((old) => new Map(old).set(event.sourceKey, event.quality!));
        if (event.type === "result") update((old) => new Map(old).set(event.sourceKey, event));
      });
      report("已完成");
    } catch (error) {
      report(
        request.signal.aborted ? "已取消" : error instanceof Error ? error.message : "测速失败",
      );
    } finally {
      mark(new Set());
      setTesting(false);
      controller.current = null;
    }
  }
  function controls(selected: string[]) {
    const keys = (selected.length ? selected : [...enabled]).filter((key) => enabled.has(key));
    const warm = keys
      .filter((key) => info.get(key)?.usable && qualities.get(key)?.state !== "degraded")
      .sort(compare)
      .slice(0, 3);
    const failed = [...results.values()]
      .filter((r) => r.status === "failed" && enabled.has(r.sourceKey))
      .map((r) => r.sourceKey);
    return (
      <div className="source-speed">
        <div className="speed-controls">
          <label>
            测速关键词{" "}
            <input
              value={keyword}
              maxLength={100}
              disabled={testing}
              onChange={(event) => change(event.target.value)}
            />
          </label>
          <button
            disabled={locked || !keys.length || keys.length > 2000}
            onClick={() => void run(keys)}
          >
            测速{selected.length ? "已选" : "筛选结果"}（{keys.length}）
          </button>
          <button
            className="secondary-button"
            disabled={locked || !warm.length}
            onClick={() => void run(warm)}
          >
            预热优质源（{warm.length}）
          </button>
          <button
            className="secondary-button"
            aria-pressed={sorted}
            disabled={testing}
            onClick={() => sort(!sorted)}
          >
            {sorted ? "恢复收藏优先" : "按速度排序"}
          </button>
          {testing ? (
            <button onClick={() => controller.current?.abort()}>停止测速</button>
          ) : (
            failed.length > 0 && (
              <button disabled={locked} onClick={() => void run(failed)}>
                重测失败源（{failed.length}）
              </button>
            )
          )}
        </div>
        <p className="muted">
          测速会发起真实搜索并计入质量。预热会试搜最多 3
          个有命中记录的快源，站点允许时可短期复用连接。
        </p>
        {total > 0 && (
          <p role="status">
            {testing ? "测速中" : message} · {results.size}/{total} ·{" "}
            {Object.entries(labels)
              .map(
                ([key, label]) =>
                  label + " " + [...results.values()].filter((item) => item.status === key).length,
              )
              .join(" · ")}
          </p>
        )}
        <AutoSpeed />
      </div>
    );
  }
  function card(key: string) {
    const result = results.get(key);
    const speed = info.get(key)!;
    return (
      <div className="source-card-meta">
        <span>
          {speed.tier}
          {speed.duration !== undefined && " · 平均 " + speed.duration + " ms"}
        </span>
        <button
          className="secondary-button"
          disabled={locked || !enabled.has(key)}
          onClick={() => void run([key])}
        >
          {active.has(key) ? "测速中…" : "测速"}
        </button>
        {result && (
          <span>
            {labels[result.status]} {result.status === "hit" && result.count + " 条"}{" "}
            {result.message} {result.status !== "skipped" && result.elapsedMs + " ms"}
          </span>
        )}
      </div>
    );
  }
  return { controls, card, qualities, sorted, compare };
}
