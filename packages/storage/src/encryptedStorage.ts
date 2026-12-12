import { existsSync, realpathSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { SecretCodec, StorageEncryptionError, type StorageKeyring } from "./secretCodec.js";
import { readStorageKeyring } from "./storageKeyring.js";

export const encryptedColumns = {
  app_settings: { column: "value_json", keys: ["key"] },
  plugin_data: { column: "value_json", keys: ["source_key", "key"] },
  source_settings: { column: "value_json", keys: ["source_key", "key"] },
  source_cookies: { column: "jar_json", keys: ["source_key"] },
  novel_records: { column: "value_json", keys: ["kind", "id"] },
  downloads: { column: "task_json", keys: ["id"] },
  download_plans: { column: "plan_json", keys: ["task_id"] },
  source_quality: { column: "value_json", keys: ["kind", "source_key"] },
} as const;

export function storageIdentity(table: keyof typeof encryptedColumns, ...keys: string[]) {
  const definition = encryptedColumns[table];
  if (keys.length !== definition.keys.length) throw new StorageEncryptionError("DATA_INVALID");
  return [table, definition.column, ...keys];
}

export function configuredKeyring(override?: StorageKeyring, dataDir?: string): StorageKeyring {
  if (override) return override;
  const file = process.env.MANSOU_STORAGE_KEY_FILE;
  if (!file) throw new StorageEncryptionError("KEY_REQUIRED");
  const ring = readStorageKeyring(file);
  if (dataDir) {
    // 检查真实路径，防止目录别名把密钥纳入普通数据备份。
    const root = path.resolve(dataDir);
    let ancestor = root;
    const missing: string[] = [];
    while (!existsSync(ancestor)) {
      missing.unshift(path.basename(ancestor));
      const parent = path.dirname(ancestor);
      if (parent === ancestor) throw new StorageEncryptionError("KEY_INVALID");
      ancestor = parent;
    }
    const realRoot = path.join(realpathSync(ancestor), ...missing);
    const relative = path.relative(realRoot, realpathSync(file));
    if (
      relative === "" ||
      (!relative.startsWith(".." + path.sep) && relative !== ".." && !path.isAbsolute(relative))
    )
      throw new StorageEncryptionError("KEY_INVALID");
  }
  return ring;
}

const ready = "mansou-storage-ready-v1";

export function createEncryptionMetadataTable(db: Database.Database) {
  db.exec(`create table if not exists storage_encryption (
    id integer primary key check (id = 1), database_id text not null,
    format_version integer not null, key_check text not null, key_checks_json text not null
  )`);
}

export function readDatabaseCodec(db: Database.Database, ring: StorageKeyring): SecretCodec | null {
  const exists = db
    .prepare("select 1 from sqlite_master where type = 'table' and name = 'storage_encryption'")
    .get();
  if (!exists) return null;
  const row = db
    .prepare(
      "select database_id, format_version, key_check, key_checks_json from storage_encryption where id = 1",
    )
    .get() as
    | { database_id: string; format_version: number; key_check: string; key_checks_json: string }
    | undefined;
  if (!row || row.format_version !== 1) throw new StorageEncryptionError("DATA_INVALID");
  const codec = new SecretCodec(ring, row.database_id);
  try {
    if (codec.decrypt(row.key_check, ["storage_encryption", "key_check", "1"]) !== ready)
      throw new Error();
    const checks: unknown = JSON.parse(row.key_checks_json);
    if (!Array.isArray(checks) || checks.length === 0 || checks.length > 32) throw new Error();
    const ids = new Set<string>();
    for (const check of checks) {
      if (typeof check !== "string") throw new Error();
      const id = (JSON.parse(check) as { keyId: string }).keyId;
      if (ids.has(id) || codec.decrypt(check, ["storage_encryption", "required_key", id]) !== ready)
        throw new Error();
      ids.add(id);
    }
    if (!ids.has((JSON.parse(row.key_check) as { keyId: string }).keyId)) throw new Error();
    return codec;
  } catch {
    codec.destroy();
    throw new StorageEncryptionError("DATA_INVALID");
  }
}

/** 保守记录曾启用的密钥；不能仅凭活动密钥的证明就允许丢失旧数据所需的钥匙。 */
export function registerActiveStorageKey(db: Database.Database, codec: SecretCodec) {
  const row = db.prepare("select key_checks_json from storage_encryption where id = 1").get() as {
    key_checks_json: string;
  };
  const checks = JSON.parse(row.key_checks_json) as string[];
  if (checks.some((check) => (JSON.parse(check) as { keyId: string }).keyId === codec.activeKeyId))
    return;
  checks.push(codec.encrypt(ready, ["storage_encryption", "required_key", codec.activeKeyId]));
  db.prepare("update storage_encryption set key_checks_json = ? where id = 1").run(
    JSON.stringify(checks),
  );
}

export function initializeDatabaseCodec(db: Database.Database, ring: StorageKeyring): SecretCodec {
  const codec = new SecretCodec(ring, randomUUID());
  try {
    db.prepare(
      "insert into storage_encryption(id, database_id, format_version, key_check, key_checks_json) values (1, ?, 1, ?, ?)",
    ).run(
      codec.databaseId,
      codec.encrypt(ready, ["storage_encryption", "key_check", "1"]),
      JSON.stringify([
        codec.encrypt(ready, ["storage_encryption", "required_key", codec.activeKeyId]),
      ]),
    );
    return codec;
  } catch (error) {
    codec.destroy();
    throw error;
  }
}
