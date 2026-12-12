import { constants, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { chmod, copyFile, mkdir, open, readdir, readFile, rename, unlink } from "node:fs/promises";
import path from "node:path";
import {
  copyEncryptedStorage,
  createStorage,
  initializeStorageKeyring,
  readStorageKeyring,
  rotateStorageKeyring,
  verifyEncryptedStorage,
  type DownloadTask,
} from "@mansou/storage";
import { readConfig } from "../config/config.js";
import { createPaths } from "../storage/paths.js";
const config = readConfig();
const paths = createPaths(config.dataDir);

const command = process.argv[2];
const target = process.argv[3];

if (command === "key-init") {
  if (!target || process.argv.length !== 4)
    throw new Error("key-init requires a new key file path");
  initializeStorageKeyring(target, "key-" + new Date().toISOString().replace(/[^0-9]/g, ""));
  console.log("密钥文件已创建；请与数据库分开保管和备份。");
} else if (command === "key-rotate") {
  const next = process.argv[4];
  if (!target || !next || process.argv.length !== 5)
    throw new Error("key-rotate requires old and new key file paths");
  rotateStorageKeyring(target, next);
  console.log("新密钥文件已创建；旧密钥保留。使用新文件执行 encrypt-copy 并验证后再切换。");
} else if (command === "encrypt-copy") {
  if (!target || process.argv.length !== 4)
    throw new Error("encrypt-copy requires a new output database path");
  const keyFile = process.env.MANSOU_STORAGE_KEY_FILE;
  if (!keyFile) throw new Error("MANSOU_STORAGE_KEY_FILE is required");
  console.log(JSON.stringify(copyEncryptedStorage(dbPath(), target, readStorageKeyring(keyFile))));
} else if (command === "verify-encryption") {
  if (process.argv.length !== 3)
    throw new Error("verify-encryption uses MANSOU_DATA_DIR and MANSOU_STORAGE_KEY_FILE");
  console.log(JSON.stringify(verifyEncryptedStorage(dbPath())));
} else if (command === "import-json") {
  await importJsonData();
} else if (command === "backup") {
  await backup(target);
} else if (command === "restore") {
  await restore(target);
} else {
  console.log(
    "Usage: pnpm --filter @mansou/server storage <key-init|key-rotate|encrypt-copy|verify-encryption|import-json|backup|restore> [file]",
  );
  process.exit(command ? 1 : 0);
}

async function importJsonData() {
  const storage = createStorage(config.dataDir);
  try {
    if (existsSync(paths.sourceData)) {
      for (const file of await readdir(paths.sourceData)) {
        if (!file.endsWith(".json")) continue;
        const sourceKey = path.basename(file, ".json");
        const data = JSON.parse(
          await readFile(path.join(paths.sourceData, file), "utf8"),
        ) as Record<string, unknown>;
        for (const [key, value] of Object.entries(data)) {
          if (key === "settings")
            storage.setSourceSettings(sourceKey, value as Record<string, unknown>);
          else storage.setPluginData(sourceKey, key, value);
        }
      }
    }
    if (existsSync(paths.cookies)) {
      for (const file of await readdir(paths.cookies)) {
        if (!file.endsWith(".json")) continue;
        const sourceKey = path.basename(file, ".json");
        storage.setCookieJar(
          sourceKey,
          JSON.parse(await readFile(path.join(paths.cookies, file), "utf8")),
        );
      }
    }
    if (existsSync(paths.downloadTasks)) {
      const tasks = JSON.parse(await readFile(paths.downloadTasks, "utf8")) as DownloadTask[];
      storage.saveDownloads(tasks);
    }
  } finally {
    storage.close();
  }
}

async function backup(file = path.join(config.dataDir, "backups", `mansou-${Date.now()}.sqlite`)) {
  requireClosedDatabase(dbPath());
  verifyEncryptedStorage(dbPath());
  await mkdir(path.dirname(file), { recursive: true });
  await copyFile(dbPath(), file, constants.COPYFILE_EXCL);
  await chmod(file, 0o600);
  console.log(file);
}

async function restore(file?: string) {
  if (!file) throw new Error("restore requires a backup file path");
  requireClosedDatabase(file);
  requireClosedDatabase(dbPath());
  // 错钥匙或损坏备份不能覆盖当前数据库。
  verifyEncryptedStorage(file);
  await mkdir(config.dataDir, { recursive: true });
  const temporary = path.join(config.dataDir, `.mansou-restore-${randomUUID()}.sqlite`);
  let created = false;
  try {
    await copyFile(file, temporary, constants.COPYFILE_EXCL);
    created = true;
    await chmod(temporary, 0o600);
    const handle = await open(temporary, "r+");
    try {
      await handle.sync();
    } finally {
      await handle.close();
    }
    requireClosedDatabase(dbPath());
    await rename(temporary, dbPath());
    created = false;
  } finally {
    if (created) await unlink(temporary);
  }
}

function dbPath() {
  return path.join(config.dataDir, "mansou.sqlite");
}

function requireClosedDatabase(file: string) {
  if (existsSync(file + "-wal") || existsSync(file + "-shm") || existsSync(file + "-journal"))
    throw new Error("Stop the service and close database connections before backup or restore");
}
