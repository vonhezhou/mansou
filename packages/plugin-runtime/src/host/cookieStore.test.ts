import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { CookieJar } from "tough-cookie";
import { createStorage } from "@mansou/storage";
import { expect, it } from "vitest";
import { SourceCookieStore } from "./cookieStore.js";

it("运行时不回读旧明文 Cookie 文件，清除和重新创建后不会复活旧账号", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mansou-cookie-encrypted-"));
  const storage = createStorage(dir);
  try {
    const legacy = new CookieJar();
    legacy.setCookieSync("legacy=old-secret; Path=/", "https://owned.test");
    await mkdir(path.join(dir, "cookies"));
    const file = path.join(dir, "cookies", "owned.json");
    const original = JSON.stringify(legacy.serializeSync());
    await writeFile(file, original);
    const cookies = new SourceCookieStore(storage, dir);
    expect(await cookies.list("owned")).toEqual([]);
    await cookies.import("owned", "https://owned.test", ["current=new-secret; Path=/"]);
    expect(await new SourceCookieStore(storage, dir).list("owned")).toMatchObject([
      { key: "current", value: "new-secret" },
    ]);
    await cookies.clear("owned");
    expect(await new SourceCookieStore(storage, dir).list("owned")).toEqual([]);
    expect(await readFile(file, "utf8")).toBe(original);
  } finally {
    storage.close();
    await rm(dir, { recursive: true, force: true });
  }
});
