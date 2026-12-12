import Database from "better-sqlite3";
import {
  encryptedColumns,
  configuredKeyring,
  readDatabaseCodec,
  storageIdentity,
} from "./encryptedStorage.js";
import { StorageEncryptionError, type StorageKeyring } from "./secretCodec.js";

/** 只读逐行认证解密；报告只包含数量和密钥 ID，不包含任何业务值。 */
export function verifyEncryptedStorage(file: string, keyring?: StorageKeyring) {
  const ring = configuredKeyring(keyring);
  const db = new Database(file, { readonly: true, fileMustExist: true });
  let codec: ReturnType<typeof readDatabaseCodec> = null;
  try {
    db.exec("begin");
    codec = readDatabaseCodec(db, ring);
    if (!codec) throw new StorageEncryptionError("DATA_INVALID");
    const tables: Record<string, number> = {};
    const keyIds = new Map<string, number>();
    for (const [table, definition] of Object.entries(encryptedColumns)) {
      let count = 0;
      for (const row of db.prepare(`select * from ${table}`).iterate() as Iterable<
        Record<string, unknown>
      >) {
        const encoded = String(row[definition.column]);
        codec.decrypt(
          encoded,
          storageIdentity(
            table as keyof typeof encryptedColumns,
            ...definition.keys.map((key) => String(row[key])),
          ),
        );
        const keyId = (JSON.parse(encoded) as { keyId: string }).keyId;
        keyIds.set(keyId, (keyIds.get(keyId) ?? 0) + 1);
        count++;
      }
      tables[table] = count;
    }
    if (
      (db.pragma("foreign_key_check") as unknown[]).length ||
      db.pragma("integrity_check", { simple: true }) !== "ok"
    )
      throw new StorageEncryptionError("DATA_INVALID");
    return {
      encrypted: true,
      formatVersion: 1,
      activeKeyId: codec.activeKeyId,
      tables,
      keyIds: Object.fromEntries(keyIds),
    };
  } finally {
    codec?.destroy();
    db.close();
  }
}
