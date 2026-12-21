import { mansouApi } from "../../api/mansou.js";
import { novelApi } from "../../api/novels.js";
import { useEffect, useRef, useState } from "react";
import type { components } from "@mansou/contracts";
import { isSourcePreferred, preferSource } from "../../lib/sourceInterest.js";

type Quality = components["schemas"]["SourceQuality"];
const labels = {
  observing: "待观察",
  normal: "正常",
  preferred: "优先",
  degraded: "已降级",
  isolated: "隔离中",
  recovering: "恢复观察",
};
const operations = {
  search: "搜索",
  details: "详情",
  catalog: "目录",
  content: "内容获取",
  download: "下载任务",
};
const reasons = {
  timeout: "超时",
  network: "连接失败",
  limited: "请求限流",
  restricted: "登录或访问受限",
  parse: "解析失败",
  source: "源执行失败",
};
export function SourceQualityStatus({
  quality,
  kind,
  sourceKey,
  enabled = true,
}: {
  quality?: Quality;
  kind: "comic" | "novel";
  sourceKey: string;
  enabled?: boolean;
}) {
  const [currentQuality, setCurrentQuality] = useState(quality);
  const [keyword, setKeyword] = useState("");
  const [retryMessage, setRetryMessage] = useState("");
  const [retrying, setRetrying] = useState(false);
  const retryController = useRef<AbortController | null>(null);
  useEffect(() => {
    setCurrentQuality(quality);
  }, [quality]);
  useEffect(
    () => () => {
      retryController.current?.abort();
    },
    [kind, sourceKey],
  );
  useEffect(() => {
    if (!enabled) retryController.current?.abort();
  }, [enabled]);
  async function retry() {
    if (!keyword.trim() || retryController.current || !enabled) return;
    const controller = new AbortController();
    retryController.current = controller;
    setRetrying(true);
    setRetryMessage("");
    let failure: string | undefined;
    try {
      if (kind === "comic") {
        await mansouApi.search(sourceKey, keyword.trim(), { page: 1 }, controller.signal, "manual");
      } else {
        await novelApi.search(
          keyword.trim(),
          1,
          (result) => {
            const source = result.sources.find((item) => item.sourceId === sourceKey);
            if (source?.status === "error") throw new Error(source.error?.message ?? "试搜失败");
            if (source?.status === "skipped")
              throw new Error("暂时无法执行，请等待上游限流或恢复验证间隔结束");
          },
          controller.signal,
          true,
          [sourceKey],
        );
      }
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
    try {
      if (!controller.signal.aborted) {
        const refreshed =
          kind === "comic"
            ? (await mansouApi.listSourceMetadata(controller.signal)).find(
                (source) => source.key === sourceKey,
              )?.quality
            : (await novelApi.state(controller.signal)).sources.find(
                (source) => source.id === sourceKey,
              )?.quality;
        if (!controller.signal.aborted) {
          setCurrentQuality(refreshed);
          setRetryMessage(
            failure ??
              (refreshed?.state === "recovering"
                ? "试搜成功，已进入恢复观察；至少五分钟后再次成功才恢复。"
                : "试搜成功。"),
          );
        }
      }
    } catch {
      if (!controller.signal.aborted)
        setRetryMessage(failure ?? "试搜已完成，状态刷新失败，请刷新源列表查看。");
    } finally {
      if (retryController.current === controller) {
        retryController.current = null;
        setRetrying(false);
      }
    }
  }
  const [preferred, setPreferred] = useState(() => isSourcePreferred(kind, sourceKey));
  return (
    <details className="source-health">
      <summary>
        搜索质量 · {labels[currentQuality?.state ?? "observing"]} · {currentQuality?.score ?? 50} 分
      </summary>
      <div className="source-health-evidence">
        <p className="muted">
          最近 7
          天按小时汇总。持续失败长期隔离，以最长七天间隔按需探测；空闲时不请求，到期不代表恢复搜索。
        </p>
        {currentQuality?.cooldownUntil && (
          <p>
            下次允许探测：{new Date(currentQuality.cooldownUntil).toLocaleString("zh-CN")}
            。退避等级 {currentQuality?.cooldownLevel ?? 0}，探测成功后仍需再次验证。
          </p>
        )}
        {currentQuality?.lastProbeAt && (
          <p>
            上次探测：{new Date(currentQuality.lastProbeAt).toLocaleString("zh-CN")} ·{" "}
            {currentQuality.lastProbeResult === "success"
              ? "成功"
              : currentQuality.lastProbeResult === "failure"
                ? "失败"
                : "已启动，暂无有效结果"}
          </p>
        )}
        {!enabled && <p>人工停用，不自动探测。</p>}
        {enabled && (
          <div>
            <label>
              试搜关键词
              <input
                value={keyword}
                maxLength={100}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="输入书名或作者"
              />
            </label>
            <button
              type="button"
              disabled={retrying || !keyword.trim()}
              onClick={() => void retry()}
            >
              {retrying ? "正在试搜…" : "立即重试"}
            </button>
            {retryMessage && <p role="status">{retryMessage}</p>}
          </div>
        )}
        {!currentQuality?.operations.length && <p>暂无有效调用记录，使用后自动积累。</p>}
        {currentQuality?.operations.map((item) => (
          <div className="source-health-operation" key={item.operation}>
            <strong>
              {operations[item.operation]} · {labels[item.state]} · {item.score} 分
            </strong>
            <p>
              成功 {item.successCount} 次 / 失败 {item.failureCount} 次 / 连续失败{" "}
              {item.consecutiveFailures} 次
            </p>
            {item.successCount + item.failureCount > 0 && (
              <p>
                成功率{" "}
                {Math.round((100 * item.successCount) / (item.successCount + item.failureCount))}%{" "}
                {item.operation === "search" &&
                  " · 命中率 " +
                    Math.round(
                      (100 * item.nonemptyCount) / (item.successCount + item.failureCount),
                    ) +
                    "%"}
              </p>
            )}
            {!!item.titleSampleCount && (
              <p>
                书名匹配率 {Math.round((100 * (item.titleMatchCount ?? 0)) / item.titleSampleCount)}
                %（首页非空搜索中 {item.titleMatchCount ?? 0}/{item.titleSampleCount} 次）
              </p>
            )}
            {!!item.exactTitleSampleCount && (
              <p>
                完全同名率{" "}
                {Math.round((100 * (item.exactTitleCount ?? 0)) / item.exactTitleSampleCount)}%（
                {item.exactTitleCount ?? 0}/{item.exactTitleSampleCount} 次）
              </p>
            )}
            {item.successCount > 0 && (
              <p>
                成功请求平均 {item.meanMs} ms · P50 ≤ {item.p50Ms} ms · P95 ≤ {item.p95Ms} ms
              </p>
            )}
            {item.lastError && (
              <p>
                上次异常为{reasons[item.lastError]}，发生于{" "}
                {new Date(item.lastFailureAt!).toLocaleString("zh-CN")}
              </p>
            )}
          </div>
        ))}
        <label className="novel-checkbox">
          <input
            type="checkbox"
            checked={preferred}
            onChange={(event) => {
              const value = event.target.checked;
              preferSource(kind, sourceKey, value);
              setPreferred(value);
            }}
          />
          本浏览器优先
        </label>
        {currentQuality && (
          <p className="muted">
            评估时间 {new Date(currentQuality.checkedAt).toLocaleString("zh-CN")}
          </p>
        )}
      </div>
    </details>
  );
}
