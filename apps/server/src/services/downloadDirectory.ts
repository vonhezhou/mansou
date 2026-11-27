import path from "node:path";
import { accessSync, constants, mkdirSync, realpathSync } from "node:fs";
import type { StorageDatabase } from "@mansou/storage";
import type { components } from "@mansou/contracts";
import { AppError } from "../errors.js";

type Settings = components["schemas"]["DownloadSettings"];
type Library = keyof Settings;
type Destination = components["schemas"]["DownloadTask"]["destination"];

function contains(parent: string, child: string) {
  const relative = path.relative(parent, child);
  return (
    relative === "" ||
    (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative))
  );
}

function canonical(directory: string): string {
  const absolute = path.resolve(directory);
  try {
    return realpathSync(absolute);
  } catch {
    const parent = path.dirname(absolute);
    return parent === absolute ? absolute : path.join(canonical(parent), path.basename(absolute));
  }
}

function assertSeparate(settings: Settings) {
  const { comics, books } = settings;
  const directories = [comics.publicDir, comics.personalDir, books.publicDir, books.personalDir];
  if (
    directories.some((directory, index) =>
      directories.some((other, otherIndex) => index !== otherIndex && contains(directory, other)),
    )
  ) {
    throw new AppError("INVALID_DOWNLOAD_DIRECTORY", "四个下载目录必须独立，不能相同或互相包含");
  }
}

function mapDirectories(settings: Settings, map: (directory: string) => string): Settings {
  const update = (library: Settings[Library]) => ({
    ...library,
    publicDir: map(library.publicDir),
    personalDir: map(library.personalDir),
  });
  return { comics: update(settings.comics), books: update(settings.books) };
}

export class DownloadDirectory {
  constructor(
    private readonly storage: StorageDatabase,
    private readonly fallback: string,
  ) {}

  settings(): Settings {
    const saved = this.storage.getSetting<Settings>("downloadLibraries");
    if (saved) return saved;
    const defaults = (library: Library) => ({
      publicDir: path.join(this.fallback, library),
      personalDir: path.join(`${this.fallback}-personal`, library),
      defaultDestination: "public" as const,
    });
    return {
      comics: defaults("comics"),
      books: defaults("books"),
    };
  }

  private directory(value: string) {
    const directory = value.trim();
    if (!path.isAbsolute(directory) || directory.includes("\0"))
      throw new AppError("INVALID_DOWNLOAD_DIRECTORY", "请填写服务器上的绝对目录路径");
    try {
      mkdirSync(directory, { recursive: true });
      accessSync(directory, constants.W_OK);
      return realpathSync(directory);
    } catch {
      throw new AppError("INVALID_DOWNLOAD_DIRECTORY", "下载目录无法创建或写入");
    }
  }

  resolve(library: Library, value?: string, destination?: Destination) {
    // 已创建任务使用固定路径，不能重新根据当前设置选择目的地。
    if (value) return this.directory(value);
    const settings = mapDirectories(this.settings(), canonical);
    assertSeparate(settings);
    const { publicDir, personalDir, defaultDestination } = settings[library];
    const selected = destination ?? defaultDestination;
    if (selected !== "public" && selected !== "personal")
      throw new AppError("INVALID_DOWNLOAD_DESTINATION", "请选择公共或个人目的地");
    return this.directory(selected === "personal" ? personalDir : publicDir);
  }

  classify(library: Library, value: string): Destination {
    const settings = this.settings()[library];
    // 只读识别历史任务，不创建目录或检查写权限。
    const directory = canonical(value);
    const publicMatch = contains(canonical(settings.publicDir), directory);
    const personalMatch = contains(canonical(settings.personalDir), directory);
    if (publicMatch === personalMatch) return "custom";
    return personalMatch ? "personal" : "public";
  }

  save(value: Settings) {
    assertSeparate(mapDirectories(value, canonical));
    const settings = mapDirectories(value, (directory) => this.directory(directory));
    assertSeparate(settings);
    this.storage.setSetting("downloadLibraries", settings);
    return settings;
  }
}
