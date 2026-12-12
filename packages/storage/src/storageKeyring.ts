import { randomBytes, randomUUID } from "node:crypto";
import {
  closeSync,
  constants,
  fstatSync,
  fsyncSync,
  linkSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { SecretCodec, StorageEncryptionError, type StorageKeyring } from "./secretCodec.js";

export function readStorageKeyring(file: string): StorageKeyring {
  let fd: number | undefined;
  try {
    if (!path.isAbsolute(file)) throw new Error();
    fd = openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    const stat = fstatSync(fd);
    if (
      !stat.isFile() ||
      stat.size === 0 ||
      stat.size > 65536 ||
      (process.platform !== "win32" && (stat.mode & 0o077) !== 0)
    )
      throw new Error();
    const ring = JSON.parse(readFileSync(fd, "utf8")) as StorageKeyring;
    const codec = new SecretCodec(ring, "00000000-0000-0000-0000-000000000000");
    codec.destroy();
    return ring;
  } catch {
    throw new StorageEncryptionError("KEY_INVALID");
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

function writeNewKeyring(file: string, ring: StorageKeyring) {
  const codec = new SecretCodec(ring, "00000000-0000-0000-0000-000000000000");
  codec.destroy();
  const temporary = path.join(path.dirname(file), `.mansou-keyring-${randomUUID()}.tmp`);
  let created = false;
  try {
    if (!path.isAbsolute(file)) throw new Error();
    const fd = openSync(
      temporary,
      constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL,
      0o600,
    );
    created = true;
    try {
      writeFileSync(fd, JSON.stringify(ring) + "\n", "utf8");
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    // 同目录硬链接原子发布完整文件；目标已存在时失败，不能覆盖旧密钥。
    linkSync(temporary, file);
    if (process.platform !== "win32") {
      const directory = openSync(path.dirname(file), constants.O_RDONLY);
      try {
        fsyncSync(directory);
      } finally {
        closeSync(directory);
      }
    }
  } catch {
    throw new StorageEncryptionError("KEY_INVALID");
  } finally {
    if (created) unlinkSync(temporary);
  }
}

/** 显式初始化；绝不覆盖已有密钥，也不在服务启动时自动生成。 */
export function initializeStorageKeyring(file: string, keyId: string) {
  writeNewKeyring(file, {
    version: 1,
    activeKeyId: keyId,
    keys: { [keyId]: randomBytes(32).toString("base64") },
  });
}

/** 先生成含新旧密钥的新文件，旧文件保持；数据库轮换另由离线副本命令完成。 */
export function rotateStorageKeyring(previousFile: string, nextFile: string) {
  const previous = readStorageKeyring(previousFile);
  let keyId: string;
  do {
    keyId = "key-" + randomBytes(12).toString("hex");
  } while (Object.hasOwn(previous.keys, keyId));
  writeNewKeyring(nextFile, {
    version: 1,
    activeKeyId: keyId,
    keys: { ...previous.keys, [keyId]: randomBytes(32).toString("base64") },
  });
}
