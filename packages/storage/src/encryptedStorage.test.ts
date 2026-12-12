import Database from "better-sqlite3";
import { randomBytes } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createStorage,
  migrate,
  verifyEncryptedStorage,
  type DownloadTask,
  type StorageKeyring,
} from "./index.js";
import { copyEncryptedStorage } from "./storageMigration.js";
import { encryptedColumns } from "./encryptedStorage.js";
import { AuthStorage } from "./auth.js";

const keys = (): StorageKeyring => ({
  version: 1,
  activeKeyId: "first",
  keys: { first: randomBytes(32).toString("base64") },
});
function temp(work: (dir: string) => void) {
  const dir = mkdtempSync(path.join(tmpdir(), "mansou-encrypted-storage-"));
  try {
    work(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const account = ["source-user", "owned-source-secret-密码😀"];
function legacy(file: string) {
  const db = new Database(file);
  migrate(db);
  new AuthStorage(db).createAdmin("existing-admin", "existing-password-hash");
  db.exec("drop table storage_encryption; delete from schema_migrations where version = 12");
  db.prepare("insert into sources(key,name)values('owned','Owned')").run();
  db.prepare("insert into plugin_data values('owned','account',?,'before')").run(
    JSON.stringify(account),
  );
  db.prepare("insert into source_cookies values('owned',?,'before')").run(
    JSON.stringify({ cookies: [{ value: account[1] }] }),
  );
  db.prepare("insert into source_settings values('owned','apiKey',?,'before')").run(
    JSON.stringify(account[1]),
  );
  db.prepare(
    "insert into novel_records(rowid,kind,id,value_json) values(17,'session','owned',?)",
  ).run(JSON.stringify({ cookies: account[1] }));
  db.prepare(
    "insert into novel_records(rowid,kind,id,value_json) values(25,'source','rule',?)",
  ).run(JSON.stringify({ header: account[1] }));
  db.exec(
    "create table preserved_sequence(id integer primary key autoincrement, note blob);insert into preserved_sequence values(99,x'0001ff');delete from preserved_sequence;create table opaque_counter(id text primary key, value integer);insert into opaque_counter values('large',9007199254740993)",
  );
  db.close();
}

describe("真实 SQLite 敏感存储", () => {
  it("备份核验不把备份父目录误当服务数据根，实际服务仍拒绝同目录密钥", () =>
    temp((root) => {
      const previous = process.env.MANSOU_STORAGE_KEY_FILE;
      try {
        const file = path.join(root, "keys.json");
        writeFileSync(file, JSON.stringify(keys()), { mode: 0o600 });
        process.env.MANSOU_STORAGE_KEY_FILE = file;
        const data = path.join(root, "data");
        const db = createStorage(data);
        db.setPluginData("owned", "account", account);
        db.close();
        const backup = path.join(root, "backup.sqlite");
        copyFileSync(path.join(data, "mansou.sqlite"), backup);
        expect(verifyEncryptedStorage(backup).encrypted).toBe(true);
        expect(() => createStorage(root)).toThrow("KEY_INVALID");
      } finally {
        if (previous === undefined) delete process.env.MANSOU_STORAGE_KEY_FILE;
        else process.env.MANSOU_STORAGE_KEY_FILE = previous;
      }
    }));

  it("混用新旧密钥期间，删除任一曾启用密钥都会在启动时被拒绝", () =>
    temp((dir) => {
      const first = keys();
      let db = createStorage(dir, { keyring: first });
      db.setPluginData("owned", "old", "old-secret");
      db.close();
      const both: StorageKeyring = {
        version: 1,
        activeKeyId: "second",
        keys: { ...first.keys, second: randomBytes(32).toString("base64") },
      };
      db = createStorage(dir, { keyring: both });
      db.setPluginData("owned", "new", "new-secret");
      db.close();
      expect(() => createStorage(dir, { keyring: first })).toThrow("DATA_INVALID");
      expect(() =>
        createStorage(dir, { keyring: { ...both, keys: { second: both.keys.second } } }),
      ).toThrow("DATA_INVALID");
      db = createStorage(dir, { keyring: both });
      expect(db.getPluginData("owned", "old")).toBe("old-secret");
      expect(db.getPluginData("owned", "new")).toBe("new-secret");
      db.close();
    }));

  it("缺少密钥时不创建库，密钥位于数据目录中时拒绝启动", () =>
    temp((dir) => {
      const previous = process.env.MANSOU_STORAGE_KEY_FILE;
      try {
        delete process.env.MANSOU_STORAGE_KEY_FILE;
        expect(() => createStorage(dir)).toThrow("KEY_REQUIRED");
        expect(existsSync(path.join(dir, "mansou.sqlite"))).toBe(false);
        const file = path.join(dir, "keys.json");
        writeFileSync(file, JSON.stringify(keys()), { mode: 0o600 });
        process.env.MANSOU_STORAGE_KEY_FILE = file;
        expect(() => createStorage(dir)).toThrow("KEY_INVALID");
        expect(existsSync(path.join(dir, "mansou.sqlite"))).toBe(false);
      } finally {
        if (previous === undefined) delete process.env.MANSOU_STORAGE_KEY_FILE;
        else process.env.MANSOU_STORAGE_KEY_FILE = previous;
      }
    }));

  it("服务启动拒绝旧明文库且不改变 schema 或记录", () =>
    temp((dir) => {
      const file = path.join(dir, "mansou.sqlite");
      legacy(file);
      const before = readFileSync(file);
      expect(() => createStorage(dir, { keyring: keys() })).toThrow("MIGRATION_REQUIRED");
      expect(readFileSync(file)).toEqual(before);
    }));

  it("各 JSON 存储均只写密文；重开后业务值和来源身份精确，错钥匙不改库", () =>
    temp((dir) => {
      const ring = keys();
      let db = createStorage(dir, { keyring: ring });
      db.upsertSource({ key: "owned", name: "Owned" });
      db.setPluginData("owned", "account", account);
      db.setSourceSettings("owned", { apiKey: account[1] });
      db.setCookieJar("owned", { cookies: account[1] });
      db.setSetting("private", account[1]);
      db.novels.save("session", "owned", { headers: account[1] });
      db.sourceQuality.update("comic", "owned", () => ({ message: account[1] }));
      const task: DownloadTask = {
        id: "task",
        sourceKey: "owned",
        comicId: "comic",
        episodeId: "chapter",
        status: "queued",
        phase: "queued",
        total: 0,
        completed: 0,
        logs: [],
        error: account[1],
        createdAt: "before",
        updatedAt: "before",
      };
      db.saveDownload(task);
      db.saveDownloadPlan("task", {
        title: account[1],
        all: false,
        outputDir: "/owned",
        episodes: [],
      });
      db.close();
      const file = path.join(dir, "mansou.sqlite");
      const raw = new Database(file, { readonly: true });
      for (const [table, definition] of Object.entries(encryptedColumns)) {
        const rows = raw.prepare(`select ${definition.column} as value from ${table}`).all() as {
          value: string;
        }[];
        expect(rows.length).toBeGreaterThan(0);
        for (const row of rows) {
          expect(row.value).not.toContain(account[1]);
          expect(JSON.parse(row.value).format).toBe("mansou:aes-256-gcm");
        }
      }
      raw.close();
      const before = readFileSync(file);
      expect(() => createStorage(dir, { keyring: keys() })).toThrow("DATA_INVALID");
      expect(readFileSync(file)).toEqual(before);
      db = createStorage(dir, { keyring: ring });
      expect(db.getPluginData("owned", "account")).toEqual(account);
      expect(db.getSourceSettings("owned")).toEqual({ apiKey: account[1] });
      expect(db.novels.get("session", "owned")).toEqual({ headers: account[1] });
      expect(db.getDownload("task")).toEqual(task);
      expect(db.listDownloads()).toEqual([task]);
      expect(db.listComicDownloads("owned", "comic")).toEqual([task]);
      expect(db.getDownloadPlan("task")?.title).toBe(account[1]);
      db.close();
    }));

  it("密文损坏或跨源替换明确报错，绝不按明文或空账号降级", () =>
    temp((dir) => {
      const ring = keys();
      const storage = createStorage(dir, { keyring: ring });
      storage.setPluginData("source-a", "account", account);
      storage.setPluginData("source-b", "account", ["other"]);
      storage.close();
      const raw = new Database(path.join(dir, "mansou.sqlite"));
      raw.exec(
        "update plugin_data set value_json=(select value_json from plugin_data where source_key='source-a') where source_key='source-b'",
      );
      raw.close();
      const reopened = createStorage(dir, { keyring: ring });
      expect(() => reopened.getPluginData("source-b", "account")).toThrow("DATA_INVALID");
      expect(reopened.getPluginData("source-a", "account")).toEqual(account);
      reopened.close();
    }));

  it("明文库必须显式复制迁移；原库保持，新库不残留测试秘密且账号/规则/行序保持", () =>
    temp((dir) => {
      const source = path.join(dir, "legacy.sqlite");
      legacy(source);
      const before = readFileSync(source);
      const ring = keys();
      const targetDir = path.join(dir, "target");
      const output = path.join(dir, "converted.sqlite");
      copyEncryptedStorage(source, output, ring);
      expect(readFileSync(source)).toEqual(before);
      expect(readFileSync(output).includes(Buffer.from(account[1]))).toBe(false);
      const raw = new Database(output);
      expect(raw.prepare("select rowid from novel_records order by rowid").all()).toEqual([
        { rowid: 17 },
        { rowid: 25 },
      ]);
      expect(
        raw.prepare("select seq from sqlite_sequence where name='preserved_sequence'").get(),
      ).toEqual({ seq: 99 });
      expect(raw.prepare("select value from opaque_counter").safeIntegers().get()).toEqual({
        value: 9007199254740993n,
      });
      raw.close();
      // createStorage 的标准文件名，不覆盖原件。
      mkdirSync(targetDir);
      renameSync(output, path.join(targetDir, "mansou.sqlite"));
      const reopened = createStorage(targetDir, { keyring: ring });
      expect(reopened.getPluginData("owned", "account")).toEqual(account);
      expect(reopened.auth.admin()?.passwordHash).toBe("existing-password-hash");
      expect(reopened.novels.get("session", "owned")).toEqual({ cookies: account[1] });
      reopened.close();
    }));

  it("坏记录导致迁移失败时移除本轮半成品，拒绝覆盖已有输出；源库始终精确", () =>
    temp((dir) => {
      const source = path.join(dir, "legacy.sqlite");
      legacy(source);
      const raw = new Database(source);
      raw.exec("update plugin_data set value_json='broken-sensitive-json'");
      raw.close();
      const before = readFileSync(source);
      const output = path.join(dir, "candidate.sqlite");
      expect(() => copyEncryptedStorage(source, output, keys())).toThrow("COPY_FAILED");
      expect(existsSync(output)).toBe(false);
      expect(readFileSync(source)).toEqual(before);
      writeFileSync(output, "existing-output");
      expect(() => copyEncryptedStorage(source, output, keys())).toThrow("COPY_FAILED");
      expect(readFileSync(output, "utf8")).toBe("existing-output");
    }));

  it("轮换生成新加密副本：新密钥独立可读，旧密钥不可读新库，旧副本仍可恢复", () =>
    temp((dir) => {
      const ring = keys();
      const storage = createStorage(dir, { keyring: ring });
      storage.setPluginData("owned", "account", account);
      storage.close();
      const rotated: StorageKeyring = {
        version: 1,
        activeKeyId: "second",
        keys: { ...ring.keys, second: randomBytes(32).toString("base64") },
      };
      const output = path.join(dir, "rotated.sqlite");
      copyEncryptedStorage(path.join(dir, "mansou.sqlite"), output, rotated);
      const raw = new Database(output, { readonly: true });
      expect(
        JSON.parse(
          (raw.prepare("select value_json from plugin_data").get() as { value_json: string })
            .value_json,
        ).keyId,
      ).toBe("second");
      raw.close();
      const rotatedDir = path.join(dir, "new");
      mkdirSync(rotatedDir);
      renameSync(output, path.join(rotatedDir, "mansou.sqlite"));
      expect(() => createStorage(rotatedDir, { keyring: ring })).toThrow("DATA_INVALID");
      const newOnly: StorageKeyring = {
        version: 1,
        activeKeyId: "second",
        keys: { second: rotated.keys.second },
      };
      const next = createStorage(rotatedDir, { keyring: newOnly });
      expect(next.getPluginData("owned", "account")).toEqual(account);
      next.close();
      expect(
        verifyEncryptedStorage(path.join(rotatedDir, "mansou.sqlite"), newOnly).keyIds,
      ).toEqual({ second: 1 });
      const original = createStorage(dir, { keyring: ring });
      expect(original.getPluginData("owned", "account")).toEqual(account);
      original.close();
    }));
});
