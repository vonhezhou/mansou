import { useEffect, useState } from "react";
import type { components } from "@mansou/contracts";
import { api } from "../api/client.js";

type Destination = components["schemas"]["DownloadDestination"];
type Settings = components["schemas"]["DownloadSettings"];
export function DownloadDestinationField(props: {
  library: keyof Settings;
  value?: Destination;
  onChange: (value: Destination) => void;
  disabled?: boolean;
}) {
  const [settings, setSettings] = useState<components["schemas"]["DownloadLibrarySettings"]>();
  const [error, setError] = useState("");
  const { library, onChange } = props;
  useEffect(() => {
    const controller = new AbortController();
    void api<Settings>("/settings/downloads", {
      signal: controller.signal,
    })
      .then((value) => {
        if (controller.signal.aborted) return;
        setSettings(value[library]);
        onChange(value[library].defaultDestination);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setError(error instanceof Error ? error.message : String(error));
      });
    return () => controller.abort();
  }, [library, onChange]);
  const selected = props.value ?? settings?.defaultDestination;
  return (
    <div>
      <label>
        下载到
        <select
          value={selected ?? ""}
          onChange={(event) => props.onChange(event.target.value as Destination)}
          disabled={props.disabled || !settings}
        >
          {!settings && <option value="">加载目的地…</option>}
          <option value="public">公共</option>
          <option value="personal">私人</option>
        </select>
      </label>
      {settings && (
        <p className="muted">
          目标目录：{selected === "personal" ? settings.personalDir : settings.publicDir}
        </p>
      )}
      {error && <p role="alert">目的地加载失败，{error}</p>}
    </div>
  );
}
