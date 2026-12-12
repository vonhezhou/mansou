import { isDeepStrictEqual } from "node:util";
import Database from "better-sqlite3";
import { closeSync, constants, fstatSync, openSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";
import { migrate } from "./index.js";
import {
  encryptedColumns,
  createEncryptionMetadataTable,
  initializeDatabaseCodec,
  readDatabaseCodec,
  storageIdentity,
} from "./encryptedStorage.js";
import { SecretCodec, type StorageKeyring } from "./secretCodec.js";

export class StorageMigrationError extends Error {
  constructor() {
    super("STORAGE_ENCRYPTION_COPY_FAILED; source database was not replaced");
    this.name = "StorageMigrationError";
  }
}

const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"';
type SchemaRow = { name: string; type: string; sql: string };

/** 离线逻辑复制：敏感数据在写入新库前加密，旧库、旧 WAL 与备份均不覆盖。 */
export function copyEncryptedStorage(
  sourceFile: string,
  destinationFile: string,
  ring: StorageKeyring,
) {
  if (path.resolve(sourceFile) === path.resolve(destinationFile)) throw new StorageMigrationError();
  // 在创建输出前校验密钥；不输出密钥或原始记录。
  const validation = new SecretCodec(ring, "00000000-0000-0000-0000-000000000000");
  validation.destroy();
  let source: Database.Database | undefined;
  let destination: Database.Database | undefined;
  let sourceCodec: SecretCodec | null = null;
  let targetCodec: SecretCodec | undefined;
  let outputIdentity: { dev: number; ino: number } | undefined;
  let complete = false;
  try {
    source = new Database(sourceFile, { readonly: true, fileMustExist: true });
    source.exec("begin");
    sourceCodec = readDatabaseCodec(source, ring);
    const schema = source
      .prepare(
        "select name, type, sql from sqlite_master where sql is not null and name not like 'sqlite_%' order by rowid",
      )
      .all() as SchemaRow[];
    if (!schema.some((row) => row.name === "schema_migrations")) throw new Error();
    const fd = openSync(
      destinationFile,
      constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY,
      0o600,
    );
    try {
      outputIdentity = fstatSync(fd);
    } finally {
      closeSync(fd);
    }
    destination = new Database(destinationFile);
    destination.pragma("journal_mode = DELETE");
    destination.pragma("foreign_keys = OFF");
    const counts: Record<string, number> = {};
    destination
      .transaction(() => {
        for (const table of schema.filter((row) => row.type === "table"))
          destination!.exec(table.sql);
        for (const table of schema.filter(
          (row) => row.type === "table" && row.name !== "storage_encryption",
        )) {
          const columns = (
            source!.prepare(`pragma table_info(${quote(table.name)})`).all() as { name: string }[]
          ).map((column) => column.name);
          const hasRowid = !/WITHOUT\s+ROWID/i.test(table.sql);
          const names = hasRowid ? ["rowid", ...columns] : columns;
          const insert = destination!.prepare(
            `insert into ${quote(table.name)} (${names.map(quote).join(",")}) values (${names.map(() => "?").join(",")})`,
          );
          const rows = source!
            .prepare(
              `select ${hasRowid ? 'rowid as "__migration_rowid__", ' : ""}* from ${quote(table.name)}`,
            )
            .safeIntegers()
            .iterate() as Iterable<Record<string, unknown>>;
          const primary = (
            source!.prepare(`pragma table_info(${quote(table.name)})`).all() as {
              name: string;
              pk: number;
            }[]
          )
            .filter((column) => column.pk > 0)
            .sort((a, b) => a.pk - b.pk)
            .map((column) => column.name);
          const lookupKeys = hasRowid ? ["rowid"] : primary;
          const verify = destination!.prepare(
            `select * from ${quote(table.name)} where ${lookupKeys.map((key) => quote(key) + " = ?").join(" and ")}`,
          );
          let count = 0;
          for (const row of rows) {
            // 先临时保留 JSON 对象；稍后使用新数据库身份加密，明文不写入目的库。
            let expectedValue: unknown;
            const definition = Object.hasOwn(encryptedColumns, table.name)
              ? encryptedColumns[table.name as keyof typeof encryptedColumns]
              : undefined;
            if (definition) {
              const identity = storageIdentity(
                table.name as keyof typeof encryptedColumns,
                ...definition.keys.map((key) => String(row[key])),
              );
              const value = sourceCodec
                ? sourceCodec.decrypt(String(row[definition.column]), identity)
                : JSON.parse(String(row[definition.column]));
              expectedValue = value;
              // targetCodec 在迁移标记表建立后统一初始化。
              if (!targetCodec) {
                createEncryptionMetadataTable(destination!);
                targetCodec = initializeDatabaseCodec(destination!, ring);
              }
              row[definition.column] = targetCodec.encrypt(value, identity);
            }
            insert.run(
              ...(hasRowid
                ? [row.__migration_rowid__, ...columns.map((column) => row[column])]
                : columns.map((column) => row[column])),
            );
            const saved = verify
              .safeIntegers()
              .get(
                ...(hasRowid ? [row.__migration_rowid__] : primary.map((key) => row[key])),
              ) as Record<string, unknown>;
            if (
              !saved ||
              columns.some((column) =>
                Buffer.isBuffer(row[column])
                  ? !Buffer.isBuffer(saved[column]) ||
                    !(row[column] as Buffer).equals(saved[column] as Buffer)
                  : saved[column] !== row[column],
              )
            )
              throw new Error();
            if (definition) {
              const identity = storageIdentity(
                table.name as keyof typeof encryptedColumns,
                ...definition.keys.map((key) => String(row[key])),
              );
              // 认证解密证明新副本可读取，不能只认为写入密文即迁移成功。
              if (
                !isDeepStrictEqual(
                  targetCodec!.decrypt(String(saved[definition.column]), identity),
                  expectedValue,
                )
              )
                throw new Error();
            }
            count++;
          }
          counts[table.name] = count;
        }
        // 自增序列可能高于现存最大 ID，不能因复制而复用已删除的身份。
        if (source!.prepare("select 1 from sqlite_master where name = 'sqlite_sequence'").get()) {
          destination!.exec("delete from sqlite_sequence");
          for (const row of source!
            .prepare("select name, seq from sqlite_sequence")
            .safeIntegers()
            .all() as {
            name: string;
            seq: bigint;
          }[])
            destination!
              .prepare("insert into sqlite_sequence(name, seq) values (?, ?)")
              .run(row.name, row.seq);
        }
        for (const item of schema.filter((row) => row.type !== "table"))
          destination!.exec(item.sql);
        migrate(destination!);
        targetCodec ??= initializeDatabaseCodec(destination!, ring);
        if (
          (destination!.pragma("foreign_key_check") as unknown[]).length !== 0 ||
          destination!.pragma("integrity_check", { simple: true }) !== "ok"
        )
          throw new Error();
        for (const [table, count] of Object.entries(counts)) {
          if (table === "schema_migrations") continue;
          const actual = destination!
            .prepare(`select count(*) as count from ${quote(table)}`)
            .get() as { count: number };
          if (actual.count !== count) throw new Error();
        }
      })
      .immediate();
    destination.close();
    destination = undefined;
    source.exec("rollback");
    source.close();
    source = undefined;
    complete = true;
    return { encrypted: true, tables: counts, sourceReplaced: false };
  } catch {
    throw new StorageMigrationError();
  } finally {
    targetCodec?.destroy();
    sourceCodec?.destroy();
    try {
      destination?.close();
    } finally {
      source?.close();
    }
    if (!complete && outputIdentity) {
      try {
        const actual = statSync(destinationFile);
        if (actual.dev === outputIdentity.dev && actual.ino === outputIdentity.ino)
          unlinkSync(destinationFile);
      } catch {
        /* 仅清理本轮创建的输出，原始库始终保持。 */
      }
    }
  }
}
