import { SecretCodec, type StorageKeyring } from "./secretCodec.js";
import {
  configuredKeyring,
  createEncryptionMetadataTable,
  registerActiveStorageKey,
  initializeDatabaseCodec,
  readDatabaseCodec,
  storageIdentity,
} from "./encryptedStorage.js";
export { SecretCodec, StorageEncryptionError, type StorageKeyring } from "./secretCodec.js";
export {
  initializeStorageKeyring,
  readStorageKeyring,
  rotateStorageKeyring,
} from "./storageKeyring.js";
import { NovelStorage } from "./novels.js";
import { SourceQualityStorage } from "./sourceQuality.js";
import type { DownloadTask, DownloadItem, SourceRecord, DownloadPlan } from "./records.js";
export type {
  DownloadTask,
  DownloadArtifact,
  DownloadPlan,
  DownloadStatus,
  DownloadPhase,
  DownloadItem,
  SourceRecord,
} from "./records.js";
import { AuthStorage } from "./auth.js";
export type { Admin, Session, ApiToken } from "./auth.js";
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";

export type StorageDatabase = ReturnType<typeof createStorage>;

export function createStorage(dataDir: string, options: { keyring?: StorageKeyring } = {}) {
  const ring = configuredKeyring(options.keyring, dataDir);
  mkdirSync(dataDir, { recursive: true });
  const db = new Database(path.join(dataDir, "mansou.sqlite"));
  const state: { codec: SecretCodec | null } = { codec: null };
  try {
    db.pragma("foreign_keys = ON");
    db.transaction(() => {
      state.codec = readDatabaseCodec(db, ring);
      // 在同一写事务中判定格式，避免两个进程首次建库时交错判断。
      if (
        !state.codec &&
        db
          .prepare(
            "select 1 from sqlite_master where type = 'table' and name not like 'sqlite_%' limit 1",
          )
          .get()
      ) {
        throw new Error("STORAGE_ENCRYPTION_MIGRATION_REQUIRED");
      }
      migrate(db);
      state.codec ??= initializeDatabaseCodec(db, ring);
      registerActiveStorageKey(db, state.codec);
    }).immediate();
    db.pragma("journal_mode = WAL");
    return new AppStorage(db, state.codec!);
  } catch (error) {
    state.codec?.destroy();
    db.close();
    throw error;
  }
}

class AppStorage {
  readonly auth: AuthStorage;
  readonly novels: NovelStorage;
  readonly sourceQuality: SourceQualityStorage;

  constructor(
    private readonly db: Database.Database,
    private readonly codec: SecretCodec,
  ) {
    this.auth = new AuthStorage(db);
    this.novels = new NovelStorage(db, codec);
    this.sourceQuality = new SourceQualityStorage(db, codec);
  }

  close() {
    this.db.close();
    this.codec.destroy();
  }

  getSetting<T>(key: string): T | undefined {
    const row = this.db.prepare("select value_json from app_settings where key = ?").get(key) as
      | { value_json: string }
      | undefined;
    return row
      ? this.codec.decrypt<T>(row.value_json, storageIdentity("app_settings", key))
      : undefined;
  }

  setSetting(key: string, value: unknown) {
    this.db
      .prepare(
        "insert into app_settings(key, value_json, updated_at) values (?, ?, ?) on conflict(key) do update set value_json = excluded.value_json, updated_at = excluded.updated_at",
      )
      .run(
        key,
        this.codec.encrypt(value, storageIdentity("app_settings", key)),
        new Date().toISOString(),
      );
  }

  getPluginData(sourceKey: string, key: string) {
    const row = this.db
      .prepare("select value_json from plugin_data where source_key = ? and key = ?")
      .get(sourceKey, key) as { value_json: string } | undefined;
    return row
      ? this.codec.decrypt(row.value_json, storageIdentity("plugin_data", sourceKey, key))
      : undefined;
  }

  setPluginData(sourceKey: string, key: string, value: unknown) {
    this.db
      .prepare(
        "insert into plugin_data(source_key, key, value_json, updated_at) values (?, ?, ?, ?) on conflict(source_key, key) do update set value_json = excluded.value_json, updated_at = excluded.updated_at",
      )
      .run(
        sourceKey,
        key,
        this.codec.encrypt(value, storageIdentity("plugin_data", sourceKey, key)),
        new Date().toISOString(),
      );
  }

  deletePluginData(sourceKey: string, key: string) {
    this.db.prepare("delete from plugin_data where source_key = ? and key = ?").run(sourceKey, key);
  }

  listSources() {
    return this.db.prepare("select * from sources order by name asc").all() as SourceRecord[];
  }

  getSource(key: string) {
    return (
      (this.db.prepare("select * from sources where key = ?").get(key) as
        | SourceRecord
        | undefined) ?? null
    );
  }

  upsertSource(input: {
    key: string;
    name: string;
    version?: string;
    scriptPath?: string;
    scriptUrl?: string;
    hash?: string;
    enabled?: boolean;
  }) {
    const now = new Date().toISOString();
    this.db
      .prepare(
        "insert into sources(key, name, version, enabled, script_path, script_url, hash, installed_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?) on conflict(key) do update set name = excluded.name, version = excluded.version, script_path = excluded.script_path, script_url = excluded.script_url, hash = excluded.hash, updated_at = excluded.updated_at",
      )
      .run(
        input.key,
        input.name,
        input.version ?? null,
        input.enabled === false ? 0 : 1,
        input.scriptPath ?? null,
        input.scriptUrl ?? null,
        input.hash ?? null,
        now,
        now,
      );
    return this.getSource(input.key);
  }

  setSourceEnabled(key: string, enabled: boolean) {
    this.db
      .prepare("update sources set enabled = ?, updated_at = ? where key = ?")
      .run(enabled ? 1 : 0, new Date().toISOString(), key);
    return this.getSource(key);
  }

  setSourceFavorite(key: string, favorite: boolean) {
    this.db.prepare("update sources set favorite = ? where key = ?").run(favorite ? 1 : 0, key);
    return this.getSource(key);
  }

  deleteSource(key: string) {
    this.db.transaction(() => {
      this.db.prepare("delete from source_settings where source_key = ?").run(key);
      this.db.prepare("delete from source_cookies where source_key = ?").run(key);
      this.db.prepare("delete from plugin_data where source_key = ?").run(key);
      this.db.prepare("delete from sources where key = ?").run(key);
      this.sourceQuality.delete("comic", key);
    })();
  }

  getSourceSettings(sourceKey: string) {
    const rows = this.db
      .prepare("select key, value_json from source_settings where source_key = ?")
      .all(sourceKey) as Array<{ key: string; value_json: string }>;
    return Object.fromEntries(
      rows.map((row) => [
        row.key,
        this.codec.decrypt(row.value_json, storageIdentity("source_settings", sourceKey, row.key)),
      ]),
    );
  }

  setSourceSettings(sourceKey: string, values: Record<string, unknown>) {
    const now = new Date().toISOString();
    const insert = this.db.prepare(
      "insert into source_settings(source_key, key, value_json, updated_at) values (?, ?, ?, ?) on conflict(source_key, key) do update set value_json = excluded.value_json, updated_at = excluded.updated_at",
    );
    const tx = this.db.transaction(() => {
      this.db.prepare("delete from source_settings where source_key = ?").run(sourceKey);
      for (const [key, value] of Object.entries(values))
        insert.run(
          sourceKey,
          key,
          this.codec.encrypt(value, storageIdentity("source_settings", sourceKey, key)),
          now,
        );
    });
    tx();
  }

  clearSourceSettings(sourceKey: string) {
    this.db.prepare("delete from source_settings where source_key = ?").run(sourceKey);
  }

  getCookieJar<T = unknown>(sourceKey: string) {
    const row = this.db
      .prepare("select jar_json from source_cookies where source_key = ?")
      .get(sourceKey) as { jar_json: string } | undefined;
    return row
      ? this.codec.decrypt<T>(row.jar_json, storageIdentity("source_cookies", sourceKey))
      : null;
  }

  setCookieJar(sourceKey: string, jar: unknown) {
    this.db
      .prepare(
        "insert into source_cookies(source_key, jar_json, updated_at) values (?, ?, ?) on conflict(source_key) do update set jar_json = excluded.jar_json, updated_at = excluded.updated_at",
      )
      .run(
        sourceKey,
        this.codec.encrypt(jar, storageIdentity("source_cookies", sourceKey)),
        new Date().toISOString(),
      );
  }

  listDownloads() {
    const rows = this.db
      .prepare("select id, task_json from downloads order by created_at asc")
      .all() as Array<{ id: string; task_json: string }>;
    return rows.map((row) =>
      this.codec.decrypt<DownloadTask>(row.task_json, storageIdentity("downloads", row.id)),
    );
  }

  listQueuedDownloadIds() {
    const rows = this.db
      .prepare("select id from downloads where status = 'queued' order by created_at asc")
      .all() as Array<{ id: string }>;
    return rows.map((row) => row.id);
  }

  listComicDownloads(sourceKey: string, comicId: string) {
    const rows = this.db
      .prepare(
        "select id, task_json from downloads where source_key = ? and comic_id = ? order by created_at asc",
      )
      .all(sourceKey, comicId) as Array<{ id: string; task_json: string }>;
    return rows.map((row) =>
      this.codec.decrypt<DownloadTask>(row.task_json, storageIdentity("downloads", row.id)),
    );
  }

  getDownload(id: string): DownloadTask | null {
    const row = this.db.prepare("select task_json from downloads where id = ?").get(id) as
      | { task_json: string }
      | undefined;
    return row
      ? this.codec.decrypt<DownloadTask>(row.task_json, storageIdentity("downloads", id))
      : null;
  }

  saveDownload(task: DownloadTask) {
    this.db
      .prepare(
        "insert into downloads(id, source_key, comic_id, episode_id, status, task_json, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?) on conflict(id) do update set source_key = excluded.source_key, comic_id = excluded.comic_id, episode_id = excluded.episode_id, status = excluded.status, task_json = excluded.task_json, updated_at = excluded.updated_at",
      )
      .run(
        String(task.id),
        String(task.sourceKey),
        String(task.comicId),
        String(task.episodeId ?? ""),
        String(task.status),
        this.codec.encrypt(task, storageIdentity("downloads", String(task.id))),
        String(task.createdAt),
        String(task.updatedAt),
      );
  }

  getDownloadPlan(id: string): DownloadPlan | undefined {
    const row = this.db
      .prepare("select plan_json from download_plans where task_id = ?")
      .get(id) as { plan_json: string } | undefined;
    return row
      ? this.codec.decrypt<DownloadPlan>(row.plan_json, storageIdentity("download_plans", id))
      : undefined;
  }
  saveDownloadPlan(id: string, plan: DownloadPlan) {
    this.db
      .prepare(
        "insert into download_plans(task_id, plan_json) values (?, ?) on conflict(task_id) do update set plan_json = excluded.plan_json",
      )
      .run(id, this.codec.encrypt(plan, storageIdentity("download_plans", id)));
  }
  deleteDownload(id: string) {
    this.db.transaction(() => {
      this.deleteDownloadItems(id);
      this.db.prepare("delete from download_plans where task_id = ?").run(id);
      this.db.prepare("delete from downloads where id = ?").run(id);
    })();
  }

  saveDownloads(tasks: DownloadTask[]) {
    const insert = this.db.prepare(
      "insert into downloads(id, source_key, comic_id, episode_id, status, task_json, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?) on conflict(id) do update set source_key = excluded.source_key, comic_id = excluded.comic_id, episode_id = excluded.episode_id, status = excluded.status, task_json = excluded.task_json, updated_at = excluded.updated_at",
    );
    const tx = this.db.transaction(() => {
      const ids = new Set(tasks.map((task) => String(task.id)));
      for (const row of this.db.prepare("select id from downloads").all() as Array<{
        id: string;
      }>) {
        if (!ids.has(row.id)) this.db.prepare("delete from downloads where id = ?").run(row.id);
      }
      for (const task of tasks) {
        insert.run(
          String(task.id),
          String(task.sourceKey),
          String(task.comicId),
          String(task.episodeId ?? ""),
          String(task.status),
          this.codec.encrypt(task, storageIdentity("downloads", String(task.id))),
          String(task.createdAt),
          String(task.updatedAt),
        );
      }
    });
    tx();
  }

  saveDownloadItem(input: {
    taskId: string;
    imageKey: string;
    filePath?: string;
    status: string;
    retryCount?: number;
    error?: string;
    errorCode?: string;
  }) {
    const id = `${input.taskId}:${input.imageKey}`;
    this.db
      .prepare(
        "insert into download_items(id, task_id, image_key, file_path, status, retry_count, error, error_code, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?) on conflict(id) do update set file_path = excluded.file_path, status = excluded.status, retry_count = excluded.retry_count, error = excluded.error, error_code = excluded.error_code, updated_at = excluded.updated_at",
      )
      .run(
        id,
        input.taskId,
        input.imageKey,
        input.filePath ?? null,
        input.status,
        input.retryCount ?? 0,
        input.error ?? null,
        input.errorCode ?? null,
        new Date().toISOString(),
      );
  }

  getDownloadItem(taskId: string, imageKey: string) {
    // 与写入共用主键定位，避免逐图恢复时反复扫描整个任务的图片记录。
    return (
      (this.db
        .prepare("select * from download_items where id = ? and task_id = ? and image_key = ?")
        .get(`${taskId}:${imageKey}`, taskId, imageKey) as DownloadItem | undefined) ?? null
    );
  }

  listDownloadItems(taskId: string) {
    return this.db
      .prepare("select * from download_items where task_id = ? order by id asc")
      .all(taskId) as DownloadItem[];
  }

  listFailedDownloadImageKeys(taskId: string) {
    const rows = this.db
      .prepare(
        "select image_key from download_items where task_id = ? and status = 'failed' order by id asc",
      )
      .all(taskId) as Array<{ image_key: string }>;
    return rows.map((row) => row.image_key);
  }

  listDownloadItemsPage(taskId: string, offset: number, limit: number, failedOnly: boolean) {
    return this.db.transaction(() => {
      const counts = this.db
        .prepare(
          "select count(*) as total, coalesce(sum(case when status = 'failed' then 1 else 0 end), 0) as failedTotal, coalesce(sum(case when status = 'failed' or coalesce(error, '') != '' then 1 else 0 end), 0) as matchingTotal from download_items where task_id = ?",
        )
        .get(taskId) as { total: number; failedTotal: number; matchingTotal: number };
      const filter = failedOnly ? " and (status = 'failed' or coalesce(error, '') != '')" : "";
      const items = this.db
        .prepare(
          `select * from download_items where task_id = ?${filter} order by id asc limit ? offset ?`,
        )
        .all(taskId, limit, offset) as DownloadItem[];
      return {
        items,
        total: failedOnly ? counts.matchingTotal : counts.total,
        failedTotal: counts.failedTotal,
        offset,
        limit,
      };
    })();
  }

  deleteDownloadItems(taskId: string) {
    this.db.prepare("delete from download_items where task_id = ?").run(taskId);
  }
}

export function migrate(db: Database.Database) {
  db.exec(`
    create table if not exists schema_migrations (
      version integer primary key,
      applied_at text not null
    );
  `);
  const current = db.prepare("select max(version) as version from schema_migrations").get() as {
    version: number | null;
  };
  const version = current.version ?? 0;
  if (version < 1) {
    db.exec(`
    create table if not exists sources (
      key text primary key,
      name text not null,
      version text,
      enabled integer not null default 1,
      script_path text,
      script_url text,
      hash text,
      installed_at text,
      updated_at text
    );
    create table if not exists source_settings (
      source_key text not null,
      key text not null,
      value_json text not null,
      updated_at text not null,
      primary key (source_key, key)
    );
    create table if not exists source_cookies (
      source_key text primary key,
      jar_json text not null,
      updated_at text not null
    );
    create table if not exists plugin_data (
      source_key text not null,
      key text not null,
      value_json text not null,
      updated_at text not null,
      primary key (source_key, key)
    );
    create table if not exists favorites (
      id text primary key,
      user_id text,
      source_key text not null,
      comic_id text not null,
      title text,
      cover text,
      created_at text not null
    );
    create table if not exists downloads (
      id text primary key,
      source_key text not null,
      comic_id text not null,
      episode_id text,
      status text not null,
      task_json text not null,
      created_at text not null,
      updated_at text not null
    );
    create table if not exists download_items (
      id text primary key,
      task_id text not null,
      image_key text not null,
      file_path text,
      status text not null,
      retry_count integer not null default 0,
      error text,
      error_code text,
      updated_at text not null
    );
    create table if not exists cache_entries (
      key text primary key,
      file_path text not null,
      size integer not null default 0,
      content_type text,
      accessed_at text not null,
      created_at text not null
    );
    create table if not exists app_settings (
      key text primary key,
      value_json text not null,
      updated_at text not null
    );
    create index if not exists idx_download_items_task_id on download_items(task_id);
    insert into schema_migrations(version, applied_at) values (1, datetime('now'));
  `);
  }
  if (version < 2) {
    const columns = db.prepare("pragma table_info(sources)").all() as Array<{ name: string }>;
    const names = new Set(columns.map((column) => column.name));
    if (!names.has("script_url")) db.exec("alter table sources add column script_url text");
    if (!names.has("hash")) db.exec("alter table sources add column hash text");
    db.exec("insert into schema_migrations(version, applied_at) values (2, datetime('now'))");
  }
  if (version < 3) {
    const columns = db.prepare("pragma table_info(download_items)").all() as Array<{
      name: string;
    }>;
    const names = new Set(columns.map((column) => column.name));
    if (!names.has("error_code")) db.exec("alter table download_items add column error_code text");
    db.exec("insert into schema_migrations(version, applied_at) values (3, datetime('now'))");
  }
  // 保留已发布的迁移版本号；阅读历史已移除，旧表和数据不再修改。
  if (version < 4) {
    db.exec("insert into schema_migrations(version, applied_at) values (4, datetime('now'))");
  }
  if (version < 6) {
    db.transaction(() => {
      db.exec(`
        create index if not exists idx_download_items_task_order on download_items(task_id, id);
        insert or ignore into schema_migrations(version, applied_at) values (6, datetime('now'));
      `);
    })();
  }
  if (version < 7) {
    db.transaction(() => {
      db.exec(`
        create table if not exists novel_records (
          kind text not null,
          id text not null,
          value_json text not null,
          primary key(kind, id)
        );
        insert into schema_migrations(version, applied_at) values (7, datetime('now'));
      `);
    })();
  }
  if (version < 8) {
    db.transaction(() => {
      db.exec(`
        alter table sources add column favorite integer not null default 0;
        insert into schema_migrations(version, applied_at) values (8, datetime('now'));
      `);
    })();
  }
  if (version < 9) {
    db.transaction(() => {
      db.exec(`
        create table if not exists source_quality (
          kind text not null,
          source_key text not null,
          value_json text not null,
          primary key(kind, source_key)
        );
        insert into schema_migrations(version, applied_at) values (9, datetime('now'));
      `);
    })();
  }
  if (version < 10) {
    db.transaction(() => {
      db.exec(`
        create table if not exists download_plans (task_id text primary key, plan_json text not null);
        insert into schema_migrations(version, applied_at) values (10, datetime('now'));
      `);
    })();
  }
  if (version < 11) {
    db.transaction(() => {
      db.exec(`
        create table if not exists source_search_leases (
          kind text not null,
          source_key text not null,
          token text not null,
          automatic integer not null,
          expires_at integer not null,
          primary key(kind, source_key)
        );
        create unique index if not exists source_search_auto_lease
          on source_search_leases(automatic) where automatic = 1;
        insert into schema_migrations(version, applied_at) values (11, datetime('now'));
      `);
    })();
  }
  if (version < 12) {
    createEncryptionMetadataTable(db);
    db.exec("insert into schema_migrations(version, applied_at) values (12, datetime('now'))");
  }
}

export { copyEncryptedStorage, StorageMigrationError } from "./storageMigration.js";

export { verifyEncryptedStorage } from "./verifyStorage.js";
