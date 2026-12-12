import { randomBytes } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

/** 仅供自有临时实例验收；不会读取、生成或覆盖部署密钥。 */
export async function temporaryStorageKey() {
  const directory = await mkdtemp(path.join(tmpdir(), "mansou-validation-keys-"));
  const file = path.join(directory, "keyring.json");
  try {
    await writeFile(
      file,
      JSON.stringify({
        version: 1,
        activeKeyId: "validation",
        keys: { validation: randomBytes(32).toString("base64") },
      }),
      { mode: 0o600 },
    );
    return { directory, file, close: () => rm(directory, { recursive: true, force: true }) };
  } catch (error) {
    await rm(directory, { recursive: true, force: true });
    throw error;
  }
}
