import { useEffect, useState } from "react";
import type { components } from "@mansou/contracts";
import { api } from "../api/client.js";

type Settings = components["schemas"]["DownloadSettings"];
export function DownloadSettingsPanel() {
  const [settings, setSettings] = useState<Settings>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void api<Settings>("/settings/downloads", { signal: controller.signal })
      .then((value) => {
        if (!controller.signal.aborted) setSettings(value);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setStatus(error instanceof Error ? error.message : String(error));
      });
    return () => controller.abort();
  }, []);
  async function save() {
    if (!settings) return;
    setBusy(true);
    setStatus("");
    try {
      setSettings(
        await api<Settings>("/settings/downloads", {
          method: "PUT",
          body: JSON.stringify(settings),
        }),
      );
      setStatus("下载目的地已保存，新建任务时生效。");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="settings-panel">
      <h2>下载目的地</h2>
      {settings && (
        <>
          <div className="download-settings-libraries">
            {(["comics", "books"] as const).map((library) => (
              <fieldset key={library} disabled={busy}>
                <legend>{library === "comics" ? "漫画" : "书籍"}</legend>
                <label>
                  公共目录
                  <input
                    value={settings[library].publicDir}
                    maxLength={4096}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        [library]: { ...settings[library], publicDir: event.target.value },
                      })
                    }
                  />
                </label>
                <label>
                  私人目录
                  <input
                    value={settings[library].personalDir}
                    maxLength={4096}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        [library]: { ...settings[library], personalDir: event.target.value },
                      })
                    }
                  />
                </label>
                <label>
                  默认目的地
                  <select
                    value={settings[library].defaultDestination}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        [library]: {
                          ...settings[library],
                          defaultDestination: event.target
                            .value as Settings[typeof library]["defaultDestination"],
                        },
                      })
                    }
                  >
                    <option value="public">公共</option>
                    <option value="personal">私人</option>
                  </select>
                </label>
              </fieldset>
            ))}
          </div>
          <p className="muted">
            填写服务器上的绝对路径，Docker
            部署时使用容器内路径。四个目录必须独立，已有任务沿用创建时的路径。
          </p>
        </>
      )}
      <button
        disabled={
          busy ||
          !settings ||
          Object.values(settings).some(
            ({ publicDir, personalDir }) => !publicDir.trim() || !personalDir.trim(),
          )
        }
        onClick={() => void save()}
      >
        {busy ? "保存中…" : "保存目的地"}
      </button>
      {status && <p role="status">{status}</p>}
    </section>
  );
}
