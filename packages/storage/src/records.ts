export type DownloadStatus = "queued" | "running" | "paused" | "completed" | "failed" | "cancelled";
export type DownloadPhase =
  | "downloading_file"
  | "queued"
  | "loading_details"
  | "loading_pages"
  | "downloading_images"
  | "writing_metadata"
  | "paused"
  | "completed"
  | "failed"
  | "cancelled";

export type DownloadArtifact = {
  format: string;
  status: "pending" | "preparing" | "ready" | "failed";
  name: string;
  url: string;
  size?: number;
  error?: string;
};

// 下载计划只用于恢复与归档，不进入公开任务快照。
export type DownloadPlan = {
  title: string;
  all: boolean;
  outputDir: string;
  episodes: Array<{ id: string; directory: string; images?: string[] }>;
};

export type DownloadTask = {
  artifacts?: DownloadArtifact[];
  archive?: DownloadArtifact;
  contentRevision?: number;
  archiveRevision?: string;
  fileFormat?: string;
  id: string;
  sourceKey: string;
  comicId: string;
  episodeId: string;
  all?: boolean;
  title?: string;
  status: DownloadStatus;
  phase: DownloadPhase;
  total: number;
  totalKnown?: boolean;
  completed: number;
  error?: string;
  errorCode?: string;
  recovered?: boolean;
  current?: string;
  logs: Array<{ time: string; phase: DownloadPhase; message: string }>;
  downloadDir?: string;
  destination?: "public" | "personal" | "custom";
  outputDir?: string;
  createdAt: string;
  updatedAt: string;
};

export type DownloadItem = {
  id: string;
  task_id: string;
  image_key: string;
  file_path: string | null;
  status: string;
  retry_count: number;
  error: string | null;
  error_code: string | null;
  updated_at: string;
};
export type SourceRecord = {
  favorite: number;
  key: string;
  name: string;
  version: string | null;
  enabled: number;
  script_path: string | null;
  script_url: string | null;
  hash: string | null;
  installed_at: string | null;
  updated_at: string | null;
};
