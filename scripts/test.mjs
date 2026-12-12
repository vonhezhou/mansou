import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

// 每轮测试独立密钥；真实 Worker 和子进程继承同一临时文件，不使用开发者密钥。
const dir = mkdtempSync(path.join(tmpdir(), "mansou-test-secrets-"));
const file = path.join(dir, "keyring.json");
try {
  writeFileSync(
    file,
    JSON.stringify({
      version: 1,
      activeKeyId: "test",
      keys: { test: randomBytes(32).toString("base64") },
    }),
    { mode: 0o600 },
  );
  const [command = "pnpm", ...args] = process.argv.slice(2);
  const result = spawnSync(
    command,
    args.length ? args : ["-r", "--workspace-concurrency=1", "test"],
    {
      stdio: "inherit",
      env: { ...process.env, MANSOU_STORAGE_KEY_FILE: file },
    },
  );
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
