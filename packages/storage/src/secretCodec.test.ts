import { randomBytes } from "node:crypto";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { inspect } from "node:util";
import { describe, expect, it } from "vitest";
import { SecretCodec, StorageEncryptionError, type StorageKeyring } from "./secretCodec.js";
import {
  initializeStorageKeyring,
  readStorageKeyring,
  rotateStorageKeyring,
} from "./storageKeyring.js";

const database = "00000000-0000-0000-0000-000000000001";
const identity = ["plugin_data", "source-a", "account"];
function ring(): StorageKeyring {
  return { version: 1, activeKeyId: "key1", keys: { key1: randomBytes(32).toString("base64") } };
}

describe("敏感存储认证加密", () => {
  it("密钥轮换原子生成新文件并保留旧文件及旧密钥", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mansou-key-rotation-"));
    try {
      const previous = path.join(dir, "previous.json"),
        next = path.join(dir, "next.json");
      initializeStorageKeyring(previous, "first");
      const original = readFileSync(previous);
      rotateStorageKeyring(previous, next);
      expect(readFileSync(previous)).toEqual(original);
      const rotated = readStorageKeyring(next);
      expect(rotated.keys.first).toBe(readStorageKeyring(previous).keys.first);
      expect(rotated.activeKeyId).not.toBe("first");
      expect(rotated.keys[rotated.activeKeyId]).toBeTruthy();
      expect(() => rotateStorageKeyring(previous, next)).toThrow("KEY_INVALID");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("同值重复写入使用独立 nonce；源账号与任意 JSON 可精确恢复，诊断不输出密钥", () => {
    const keys = ring();
    const codec = new SecretCodec(keys, database);
    const secret = ["账号😀", "secret-password"];
    const first = codec.encrypt(secret, identity),
      second = codec.encrypt(secret, identity);
    expect(first).not.toBe(second);
    expect(first).not.toContain("secret-password");
    expect(codec.decrypt(first, identity)).toEqual(secret);
    expect(inspect(codec)).not.toContain(keys.keys.key1);
    for (const value of [null, false, 0, "", { nested: [true, "中文"] }])
      expect(codec.decrypt(codec.encrypt(value, identity), identity)).toEqual(value);
  });

  it("拒绝跨表、跨源、跨记录和跨数据库替换，以及错误的密钥", () => {
    const keys = ring();
    const codec = new SecretCodec(keys, database);
    const encoded = codec.encrypt(["user", "secret"], identity);
    for (const target of [
      ["source_cookies", "source-a", "account"],
      ["plugin_data", "source-b", "account"],
      ["plugin_data", "source-a", "other"],
    ])
      expect(() => codec.decrypt(encoded, target)).toThrow(StorageEncryptionError);
    expect(() =>
      new SecretCodec(keys, "00000000-0000-0000-0000-000000000002").decrypt(encoded, identity),
    ).toThrow(StorageEncryptionError);
    expect(() => new SecretCodec(ring(), database).decrypt(encoded, identity)).toThrow(
      StorageEncryptionError,
    );
  });

  it.each(["nonce", "tag", "ciphertext", "keyId", "version"])(
    "篡改 %s 后失败，不能退回明文",
    (field) => {
      const codec = new SecretCodec(ring(), database);
      const encoded = JSON.parse(codec.encrypt("do-not-leak", identity));
      encoded[field] =
        field === "version"
          ? 2
          : field === "keyId"
            ? "unknown"
            : Buffer.alloc(field === "nonce" ? 12 : field === "tag" ? 16 : 1).toString("base64");
      expect(() => codec.decrypt(JSON.stringify(encoded), identity)).toThrow("DATA_INVALID");
      expect(() => codec.decrypt(JSON.stringify({ password: "do-not-leak" }), identity)).toThrow(
        "DATA_INVALID",
      );
    },
  );

  it("新写入使用活动密钥，保留旧密钥时可读旧记录；缺少旧密钥明确拒绝", () => {
    const keys = ring();
    const first = new SecretCodec(keys, database).encrypt("old", identity);
    const rotated: StorageKeyring = {
      version: 1,
      activeKeyId: "key2",
      keys: { ...keys.keys, key2: randomBytes(32).toString("base64") },
    };
    const codec = new SecretCodec(rotated, database);
    expect(codec.decrypt(first, identity)).toBe("old");
    expect(JSON.parse(codec.encrypt("new", identity)).keyId).toBe("key2");
    expect(() =>
      new SecretCodec({ ...rotated, keys: { key2: rotated.keys.key2 } }, database).decrypt(
        first,
        identity,
      ),
    ).toThrow(StorageEncryptionError);
    codec.destroy();
    expect(() => codec.encrypt("new", identity)).toThrow(StorageEncryptionError);
  });

  it("密钥文件显式创建、权限受限且不可覆盖；错误内容不会进入异常", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mansou-keyring-"));
    try {
      const file = path.join(dir, "keys.json");
      initializeStorageKeyring(file, "first");
      const before = readFileSync(file);
      expect(readStorageKeyring(file).activeKeyId).toBe("first");
      expect(() => initializeStorageKeyring(file, "second")).toThrow(StorageEncryptionError);
      expect(readFileSync(file)).toEqual(before);
      chmodSync(file, 0o644);
      if (process.platform !== "win32")
        expect(() => readStorageKeyring(file)).toThrow(StorageEncryptionError);
      chmodSync(file, 0o600);
      writeFileSync(file, '{"private":"must-not-appear"}');
      expect(() => readStorageKeyring(file)).toThrow("KEY_INVALID");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
