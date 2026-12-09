import { useRef, useState } from "react";
import type { AuthSession } from "../../api/auth.js";
import { TokenPanel } from "../auth/TokenPanel.js";

export function McpPanel({ authMode }: { authMode: AuthSession["mode"] }) {
  const [token, setToken] = useState("");
  const [managingTokens, setManagingTokens] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const configRef = useRef<HTMLTextAreaElement>(null);
  const endpoint = new URL("/mcp", window.location.origin).href;
  const required = authMode === "required";
  const ready = !required || Boolean(token.trim());
  const config = ready
    ? JSON.stringify(
        {
          mcpServers: {
            mansou: {
              type: "http",
              url: endpoint,
              ...(required ? { headers: { Authorization: `Bearer ${token.trim()}` } } : {}),
            },
          },
        },
        null,
        2,
      )
    : "";

  function changeToken(value: string) {
    setToken(value);
    setFeedback(null);
  }
  function selectConfig() {
    configRef.current?.focus();
    configRef.current?.select();
  }
  async function copy() {
    setFeedback(null);
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(config);
        setFeedback({ text: "配置已复制，请粘贴到 CC Switch。" });
        return;
      } catch {
        // HTTPS 剪贴板权限被拒绝时，仍尝试当前点击触发的传统复制。
      }
    }
    selectConfig();
    try {
      // NUC 等 HTTP 局域网站点没有 Clipboard API，保留浏览器支持的复制路径。
      if (document.execCommand("copy")) {
        setFeedback({ text: "配置已复制，请粘贴到 CC Switch。" });
        return;
      }
    } catch {
      // 不把权限不足或浏览器不支持误报为复制成功，保留已选中的配置。
    }
    setFeedback({ text: "自动复制失败，配置已选中，请长按或使用复制快捷键。", error: true });
  }

  return (
    <section className="settings-panel mcp-panel" aria-label="AI / MCP 接入">
      <h2>AI / MCP 接入</h2>
      <p className="muted">让 AI 帮你搜索漫画与小说、创建下载任务，并查询成品。</p>
      <label>
        MCP 地址 · Streamable HTTP
        <input readOnly value={endpoint} onFocus={(event) => event.target.select()} />
      </label>
      {required ? (
        <>
          <label>
            API Token
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={token}
              onChange={(event) => changeToken(event.target.value)}
              placeholder="粘贴已有 Token，或在下方创建"
            />
          </label>
          <p className="muted">配置包含 Token，仅保留在当前页面；离开设置后清空。</p>
          <button
            type="button"
            className="secondary-button"
            aria-expanded={managingTokens}
            onClick={() => {
              setManagingTokens(!managingTokens);
              changeToken("");
            }}
          >
            {managingTokens ? "收起 Token 管理并清空" : "创建与管理 Token"}
          </button>
          {managingTokens && (
            <div className="mcp-token-management">
              <TokenPanel onSecretChange={changeToken} />
            </div>
          )}
        </>
      ) : (
        <p className="muted">当前服务为免登录模式，配置无需 Token。</p>
      )}
      <label>
        CC Switch 配置
        <textarea
          ref={configRef}
          readOnly
          spellCheck={false}
          rows={required ? 14 : 10}
          value={config}
          placeholder="填写或创建 API Token 后生成完整配置"
        />
      </label>
      <div className="actions">
        <button type="button" disabled={!ready} onClick={() => void copy()}>
          复制 CC Switch 配置
        </button>
        <button type="button" className="secondary-button" disabled={!ready} onClick={selectConfig}>
          全选配置
        </button>
      </div>
      {feedback && (
        <p
          role={feedback.error ? "alert" : "status"}
          className={feedback.error ? "alert" : undefined}
        >
          {feedback.text}
        </p>
      )}
      <p className="muted">
        在 CC Switch 中打开「MCP → 添加 MCP → 粘贴配置」，保存并为目标应用启用。
      </p>
    </section>
  );
}
