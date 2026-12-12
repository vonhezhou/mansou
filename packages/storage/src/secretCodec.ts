import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

export class StorageEncryptionError extends Error {
  constructor(readonly code: "KEY_REQUIRED" | "KEY_INVALID" | "DATA_INVALID") {
    super(`Storage encryption failed (${code})`);
    this.name = "StorageEncryptionError";
  }
}

export type StorageKeyring = {
  version: 1;
  activeKeyId: string;
  keys: Record<string, string>;
};

const keyIdPattern = /^[A-Za-z0-9_-]{1,64}$/;
const databaseIdPattern = /^[a-f0-9-]{36}$/;
function decodeBase64(value: unknown, length?: number): Buffer {
  if (typeof value !== "string") throw new Error();
  const bytes = Buffer.from(value, "base64");
  if (bytes.toString("base64") !== value || (length !== undefined && bytes.length !== length))
    throw new Error();
  return bytes;
}

/** 密钥只保留在私有字段中，避免普通对象诊断意外输出。 */
export class SecretCodec {
  readonly activeKeyId: string;
  readonly databaseId: string;
  #keys = new Map<string, Buffer>();

  constructor(input: unknown, databaseId: string) {
    try {
      if (!databaseIdPattern.test(databaseId)) throw new Error();
      const ring = input as StorageKeyring;
      if (
        !ring ||
        ring.version !== 1 ||
        !keyIdPattern.test(ring.activeKeyId) ||
        !ring.keys ||
        typeof ring.keys !== "object" ||
        Array.isArray(ring.keys)
      )
        throw new Error();
      const entries = Object.entries(ring.keys);
      if (entries.length === 0 || entries.length > 32) throw new Error();
      for (const [id, value] of entries) {
        if (!keyIdPattern.test(id)) throw new Error();
        const master = decodeBase64(value, 32);
        try {
          this.#keys.set(
            id,
            Buffer.from(hkdfSync("sha256", master, databaseId, "mansou-storage-v1", 32)),
          );
        } finally {
          master.fill(0);
        }
      }
      if (!this.#keys.has(ring.activeKeyId)) throw new Error();
      this.activeKeyId = ring.activeKeyId;
      this.databaseId = databaseId;
    } catch {
      this.destroy();
      throw new StorageEncryptionError("KEY_INVALID");
    }
  }

  encrypt(value: unknown, identity: readonly string[]): string {
    try {
      const json = JSON.stringify(value);
      if (json === undefined) throw new Error();
      const nonce = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", this.#keys.get(this.activeKeyId)!, nonce, {
        authTagLength: 16,
      });
      cipher.setAAD(this.aad(this.activeKeyId, identity));
      const ciphertext = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
      return JSON.stringify({
        format: "mansou:aes-256-gcm",
        version: 1,
        keyId: this.activeKeyId,
        nonce: nonce.toString("base64"),
        tag: cipher.getAuthTag().toString("base64"),
        ciphertext: ciphertext.toString("base64"),
      });
    } catch {
      throw new StorageEncryptionError("DATA_INVALID");
    }
  }

  decrypt<T>(encoded: string, identity: readonly string[]): T {
    try {
      const value = JSON.parse(encoded);
      if (
        !value ||
        value.format !== "mansou:aes-256-gcm" ||
        value.version !== 1 ||
        typeof value.keyId !== "string" ||
        !this.#keys.has(value.keyId)
      )
        throw new Error();
      const decipher = createDecipheriv(
        "aes-256-gcm",
        this.#keys.get(value.keyId)!,
        decodeBase64(value.nonce, 12),
        { authTagLength: 16 },
      );
      decipher.setAAD(this.aad(value.keyId, identity));
      decipher.setAuthTag(decodeBase64(value.tag, 16));
      const plaintext = Buffer.concat([
        decipher.update(decodeBase64(value.ciphertext)),
        decipher.final(),
      ]);
      try {
        return JSON.parse(plaintext.toString("utf8")) as T;
      } finally {
        plaintext.fill(0);
      }
    } catch {
      // 不携带密文、原数据、密钥或底层异常正文。
      throw new StorageEncryptionError("DATA_INVALID");
    }
  }

  destroy() {
    for (const key of this.#keys.values()) key.fill(0);
    this.#keys.clear();
  }

  private aad(keyId: string, identity: readonly string[]) {
    if (identity.length === 0 || identity.some((part) => typeof part !== "string"))
      throw new Error();
    return Buffer.from(JSON.stringify(["mansou-storage", 1, this.databaseId, keyId, ...identity]));
  }
}
