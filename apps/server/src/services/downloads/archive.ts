import path from "node:path";
import { readdir, stat } from "node:fs/promises";
import { createReadStream, createWriteStream, type ReadStream } from "node:fs";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import yazl from "yazl";

export async function zipDirectory(
  sourceDir: string,
  outputFile: string,
  manifest?: Array<{ full: string; relative: string }>,
  signal?: AbortSignal,
) {
  // 先完成目录遍历，避免遍历失败时留下未关闭的输出流。
  const files = manifest ?? (await archiveFiles(sourceDir, ""));
  signal?.throwIfAborted();
  const zip = new yazl.ZipFile();
  const output = zip.outputStream as Readable;
  const readers = new Map<ReadStream, Promise<void>>();
  // 显式拥有输入流，取消后等待文件句柄关闭再释放调度槽位。
  zip.on("error", (error: Error) => output.destroy(error));
  try {
    for (const file of files) {
      const compressedImage = /\.(?:jpe?g|png|webp|gif|avif)$/i.test(file.relative);
      zip.addReadStreamLazy(file.relative, { compress: !compressedImage }, (callback) => {
        if (signal?.aborted || output.destroyed) {
          callback(new Error("归档读取已停止"), output);
          return;
        }
        const reader = createReadStream(file.full);
        reader.on("error", (error) => output.destroy(error));
        const closed = new Promise<void>((resolve) => reader.once("close", resolve));
        readers.set(reader, closed);
        void closed.then(() => readers.delete(reader));
        callback(null, reader);
      });
    }
    zip.end();
    await pipeline(output, createWriteStream(outputFile), { signal });
  } finally {
    output.destroy();
    const pending = [...readers];
    for (const [reader] of pending) reader.destroy();
    await Promise.all(pending.map(([, closed]) => closed));
  }
}

async function archiveFiles(
  dir: string,
  prefix: string,
): Promise<Array<{ full: string; relative: string }>> {
  const files: Array<{ full: string; relative: string }> = [];
  const entries = await readdir(dir, { withFileTypes: true });
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const info of entries) {
    const entry = info.name;
    if (entry.endsWith(".cbz") || /\.cbz\.[\da-f-]+\.tmp$/.test(entry) || entry === "metadata.json")
      continue;
    const full = path.join(dir, entry);
    const relative = prefix ? `${prefix}/${entry}` : entry;
    // 普通目录项已带类型；仅符号链接需要查询目标，保持原有的跟随行为。
    const type = info.isSymbolicLink() ? await stat(full) : info;
    if (type.isDirectory()) files.push(...(await archiveFiles(full, relative)));
    else if (type.isFile()) files.push({ full, relative });
  }
  return files;
}
