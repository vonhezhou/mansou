import { NovelEngineExecutor } from "./engineExecutor.js";
import { createHash, randomUUID } from "node:crypto";
import {
  parseSources,
  sourceFingerprint,
  SourceError,
  assertSupported,
  assertDownloadSupported,
  fetchSubscription,
  type SubscriptionResult,
  type Catalog,
  searchAll,
  type BookSource,
  type RegisteredSource,
  type SourceOutcome,
  type SearchOptions,
  loginFields,
} from "@mansou/novel-engine";
import { titleMatcher, type components } from "@mansou/contracts";
import type { StorageDatabase } from "@mansou/storage";
import { AppError } from "../../errors.js";
import { searchBoostDelay, type SourceQualityService } from "../sourceQuality.js";
import { ZlibraryClient, ZLIBRARY_RULE, isZlibrary } from "../../sources/zlibrary/client.js";

type Source = components["schemas"]["NovelSource"];
type Subscription = components["schemas"]["NovelSubscription"];
type Settings = components["schemas"]["NovelSubscriptionRequest"];
export type SourceRecord = { summary: Source; raw: BookSource };
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const local: Subscription = { id: "local", name: "自定义书源", enabled: true, count: 0 };

export class NovelSourceService {
  private mutation: Promise<unknown> = Promise.resolve();
  private readonly previewCatalogs = new Map<string, { value: Catalog; expires: number }>();
  private catalogKey(source: SourceRecord, bookUrl: string) {
    return JSON.stringify([
      source.summary.id,
      source.summary.hash,
      this.engine.sessions.version(source.summary.id),
      bookUrl,
    ]);
  }
  constructor(
    private readonly db: StorageDatabase["novels"],
    private readonly fetcher: typeof fetch,
    private readonly timeoutMs: number,
    private readonly engine: NovelEngineExecutor,
    private readonly quality?: SourceQualityService,
    private readonly zlibrary?: ZlibraryClient,
  ) {
    if (zlibrary) {
      const record = this.record({ ...ZLIBRARY_RULE, enabled: false }, "local");
      if (!this.db.get("source", record.summary.id))
        this.db.save("source", record.summary.id, record);
    }
    // 运行时能力升级后重算旧记录，避免旧的“不支持”标记挡住新实现；用户状态和规则快照保持不变。
    this.db.transaction(() => {
      for (const row of this.db.list<SourceRecord>("source")) {
        const checked = this.record(row.raw, row.summary.groupId).summary;
        const summary = {
          ...row.summary,
          hash: checked.hash,
          searchSupported: checked.searchSupported,
          downloadSupported: checked.downloadSupported,
          searchError: checked.searchError,
          downloadError: checked.downloadError,
        };
        if (JSON.stringify(summary) !== JSON.stringify(row.summary))
          this.db.save("source", row.summary.id, { ...row, summary });
        this.quality?.register(
          "novel",
          row.summary.id,
          summary.hash,
          row.summary.hash === hash(JSON.stringify(row.raw)) ? row.summary.hash : undefined,
        );
      }
    });
  }
  private serialize<T>(work: () => Promise<T>): Promise<T> {
    const next = this.mutation.then(work);
    this.mutation = next.catch(() => {});
    return next;
  }
  state(): components["schemas"]["NovelState"] {
    const sources = this.db.list<SourceRecord>("source").map((row) => {
      this.quality?.register("novel", row.summary.id, row.summary.hash);
      const groupEnabled =
        row.summary.groupId === "local" ||
        this.db.get<Subscription>("subscription", row.summary.groupId)?.enabled === true;
      this.quality?.setEnabled("novel", row.summary.id, row.summary.enabled && groupEnabled);
      return {
        ...row.summary,
        url: this.zlibrary && isZlibrary(row.raw) ? this.zlibrary.domain() : row.summary.url,
        quality: this.quality?.snapshot("novel", row.summary.id, row.summary.hash),
      };
    });
    const subscriptions = [local, ...this.db.list<Subscription>("subscription")].map((group) => ({
      ...group,
      count: sources.filter((source) => source.groupId === group.id).length,
    }));
    return { sources, subscriptions };
  }
  source(id: string, requireEnabled = true): SourceRecord {
    const row = this.db.get<SourceRecord>("source", id);
    if (!row) throw new AppError("SOURCE_NOT_FOUND", "书源不存在");
    const group =
      row.summary.groupId === "local"
        ? local
        : this.db.get<Subscription>("subscription", row.summary.groupId);
    if (requireEnabled && (!row.summary.enabled || !group?.enabled))
      throw new AppError("VALIDATION_ERROR", "书源或订阅尚未启用");
    return row;
  }
  private record(raw: BookSource, groupId: string): SourceRecord {
    const id = `${groupId}:${hash(raw.bookSourceUrl).slice(0, 16)}`;
    const old = this.db.get<SourceRecord>("source", id);
    let searchError: string | undefined, downloadError: string | undefined;
    try {
      if (!(this.zlibrary && isZlibrary(raw))) assertSupported(raw);
    } catch (error) {
      searchError = String(error instanceof Error ? error.message : error);
    }
    try {
      if (!(this.zlibrary && isZlibrary(raw))) assertDownloadSupported(raw);
    } catch (error) {
      downloadError = String(error instanceof Error ? error.message : error);
    }
    return {
      raw,
      summary: {
        id,
        groupId,
        name: raw.bookSourceName,
        provider: isZlibrary(raw) ? "zlibrary" : undefined,
        url: raw.bookSourceUrl,
        hash: sourceFingerprint(raw),
        enabled: old?.summary.enabled ?? raw.enabled !== false,
        favorite: old?.summary.favorite ?? false,
        searchSupported: !searchError,
        downloadSupported: !downloadError,
        searchError,
        downloadError,
      },
    };
  }
  import(input: unknown) {
    const values = parseSources(input);
    const records = values.map((value) => this.record(value, "local"));
    const accepted = records.filter((row) => row.summary.downloadSupported);
    this.db.transaction(() => {
      for (const row of accepted) this.db.save("source", row.summary.id, row);
    });
    return {
      ...this.state(),
      importedCount: accepted.length,
      rejected: records
        .filter((row) => !row.summary.downloadSupported)
        .map((row) => ({
          name: row.summary.name,
          reason: row.summary.downloadError!,
        })),
    };
  }
  batch(ids: string[], action: "enable" | "disable" | "delete") {
    const rows = [...new Set(ids)].map((id) => this.source(id, false));
    if (action === "delete" && rows.some((row) => isZlibrary(row.raw)))
      throw new AppError("SOURCE_BUILTIN", "内置 Z-Library 源可停用");
    if (action === "enable" && rows.some((row) => !row.summary.downloadSupported))
      throw new AppError("VALIDATION_ERROR", "选择中含不支持下载的书源，请先移除这些书源");
    this.db.transaction(() => {
      for (const row of rows) {
        if (action === "delete") {
          this.engine.sessions.clear(row.summary.id);
          this.db.delete("source", row.summary.id);
          this.quality?.delete("novel", row.summary.id);
        } else {
          this.quality?.setEnabled("novel", row.summary.id, action === "enable");
          this.db.save("source", row.summary.id, {
            ...row,
            summary: { ...row.summary, enabled: action === "enable" },
          });
        }
      }
    });
    return this.state();
  }
  setEnabled(id: string, enabled: boolean) {
    const row = this.source(id, false);
    this.quality?.setEnabled("novel", id, enabled);
    row.summary.enabled = enabled;
    this.db.save("source", id, row);
    return this.state();
  }
  setFavorite(id: string, favorite: boolean) {
    const row = this.source(id, false);
    row.summary.favorite = favorite;
    this.db.save("source", id, row);
    return this.state();
  }
  deleteSource(id: string) {
    if (isZlibrary(this.source(id, false).raw))
      throw new AppError("SOURCE_BUILTIN", "内置 Z-Library 源可停用");
    this.engine.sessions.clear(id);
    this.db.delete("source", id);
    this.quality?.delete("novel", id);
    return this.state();
  }
  account(id: string) {
    const { raw } = this.source(id, false);
    if (this.zlibrary && isZlibrary(raw))
      return this.zlibrary.account().then((account) => ({
        ...account,
        loginSupported: true,
        methods: ["password", "cookies"] as const,
        fields: [
          { name: "username", label: "账号", type: "text" as const },
          { name: "password", label: "密码", type: "password" as const },
        ],
      }));
    return {
      loginSupported: Boolean(raw.loginUrl),
      loggedIn: this.engine.sessions.get(id).loggedIn,
      fields: loginFields(raw),
    };
  }
  async login(id: string, values: Record<string, string>, signal?: AbortSignal) {
    const { raw } = this.source(id, false);
    if (this.zlibrary && isZlibrary(raw)) {
      if (values.method === "cookies")
        await this.zlibrary.loginCookies(
          values.remix_userid ?? "",
          values.remix_userkey ?? "",
          signal,
        );
      else await this.zlibrary.login(values.username ?? "", values.password ?? "", signal);
      return this.account(id);
    }
    const fields = loginFields(raw);
    const allowed = new Set(fields.map((field) => field.name));
    if (Object.keys(values).some((name) => !allowed.has(name)))
      throw new AppError("VALIDATION_ERROR", "登录字段不在书源表单定义中");
    this.engine.sessions.clear(id);
    const version = this.engine.sessions.version(id);
    try {
      await this.engine.execute("login", [raw, values], signal, id);
    } catch (error) {
      if (this.engine.sessions.version(id) === version) this.engine.sessions.clear(id);
      throw error;
    }
    return this.account(id);
  }
  logout(id: string) {
    const source = this.source(id, false);
    if (this.zlibrary && isZlibrary(source.raw)) this.zlibrary.logout();
    this.engine.sessions.clear(id);
    return this.account(id);
  }
  private subscription(id: string) {
    const group = this.db.get<Subscription>("subscription", id);
    if (!group) throw new AppError("SOURCE_NOT_FOUND", "书源订阅不存在");
    return group;
  }
  private async fetchSources(url: string) {
    return fetchSubscription(url, { fetcher: this.fetcher, timeoutMs: this.timeoutMs });
  }
  private replace(group: Subscription, { sources, warning }: SubscriptionResult) {
    this.db.transaction(() => {
      const incoming = sources.map((raw) => this.record(raw, group.id));
      const records = incoming.filter((row) => row.summary.downloadSupported);
      // 部分订阅失败时仍保留未获取的旧规则，但明确变为不支持下载的规则必须移除。
      for (const row of incoming)
        if (!row.summary.downloadSupported) {
          this.engine.sessions.clear(row.summary.id);
          this.db.delete("source", row.summary.id);
          this.quality?.delete("novel", row.summary.id);
        }
      const ids = new Set(records.map((row) => row.summary.id));
      for (const old of this.db.list<SourceRecord>("source"))
        if (!warning && old.summary.groupId === group.id && !ids.has(old.summary.id)) {
          if (old.summary.favorite)
            this.db.save("source", old.summary.id, {
              ...old,
              summary: { ...old.summary, missingFromSubscription: true },
            });
          else {
            this.engine.sessions.clear(old.summary.id);
            this.db.delete("source", old.summary.id);
            this.quality?.delete("novel", old.summary.id);
          }
        }
      for (const row of records) this.db.save("source", row.summary.id, row);
      this.db.save("subscription", group.id, {
        ...group,
        count: records.length,
        updatedAt: new Date().toISOString(),
        error:
          [
            warning,
            incoming.length > records.length
              ? `已拒绝 ${incoming.length - records.length} 个不支持下载的书源`
              : undefined,
          ]
            .filter(Boolean)
            .join("；") || undefined,
      });
    });
    return this.state();
  }
  saveSubscription(settings: Settings, id?: string) {
    return this.serialize(async () => {
      const old = id ? this.subscription(id) : undefined;
      const url = new URL(settings.url).href;
      if (
        this.db
          .list<Subscription>("subscription")
          .some((group) => group.id !== id && group.url === url)
      )
        throw new AppError("VALIDATION_ERROR", "订阅地址已存在");
      const group: Subscription = {
        id: id ?? randomUUID(),
        name: settings.name,
        url,
        enabled: settings.enabled ?? old?.enabled ?? true,
        count: old?.count ?? 0,
      };
      if (old && old.url === url) {
        this.db.save("subscription", group.id, { ...old, ...group });
        return this.state();
      }
      return this.replace(group, await this.fetchSources(url));
    });
  }
  refresh(id: string) {
    return this.serialize(async () => {
      const group = this.subscription(id);
      try {
        return this.replace(group, await this.fetchSources(group.url!));
      } catch (error) {
        this.db.save("subscription", id, {
          ...group,
          error: `${error instanceof Error ? error.message : String(error)}；已保留旧规则`,
        });
        throw error;
      }
    });
  }
  deleteSubscription(id: string) {
    return this.serialize(async () => {
      this.subscription(id);
      this.db.transaction(() => {
        for (const source of this.db.list<SourceRecord>("source"))
          if (source.summary.groupId === id) {
            this.engine.sessions.clear(source.summary.id);
            this.db.delete("source", source.summary.id);
            this.quality?.delete("novel", source.summary.id);
          }
        this.db.delete("subscription", id);
      });
      return this.state();
    });
  }
  search(
    keyword: string,
    page: number,
    ids?: string[],
    signal?: AbortSignal,
    onProgress?: (
      progress: Parameters<NonNullable<SearchOptions["onProgress"]>>[0] & {
        candidateSources: number;
        previewIds?: string[];
        skippedSources: Array<{ sourceKey: string; sourceName: string; cooldownUntil: string }>;
      },
    ) => void | Promise<void>,
    includeIsolated = false,
    preferences: Record<string, number> = {},
  ) {
    const requested = ids?.length ? [...new Set(ids)] : undefined;
    if (requested && requested.length > 100)
      throw new AppError("VALIDATION_ERROR", "每次最多搜索 100 个书源，请选择部分书源");
    // 搜索只读取一次候选规则，不构建管理页快照。实际执行前仍重新检查源和订阅启用状态。
    const rows = new Map<string, SourceRecord>();
    if (requested) {
      for (const id of requested) rows.set(id, this.source(id));
    } else {
      const enabled = new Set([
        local.id,
        ...this.db
          .list<Subscription>("subscription")
          .filter((group) => group.enabled)
          .map((group) => group.id),
      ]);
      for (const row of this.db.list<SourceRecord>("source")) {
        const source = row.summary;
        if (
          source.enabled &&
          source.searchSupported &&
          source.downloadSupported &&
          enabled.has(source.groupId)
        )
          rows.set(source.id, row);
      }
    }
    const selected = [...rows.keys()];
    const plan = this.quality?.plan(
      "novel",
      selected.map((key) => ({ key, version: rows.get(key)!.summary.hash })),
      includeIsolated,
      preferences,
    );
    const intents = new Map(plan?.sources.map((item) => [item.sourceKey, item.intent]));
    const scheduled = plan ? [...intents.keys()] : selected;
    const skippedSources = (plan?.skipped ?? []).map((item) => ({
      ...item,
      sourceName: rows.get(item.sourceKey)!.summary.name,
    }));
    const sources: RegisteredSource[] = scheduled.map((id) => {
      const row = rows.get(id)!;
      return {
        id,
        source: row.raw,
        supported: row.summary.searchSupported,
        reason: row.summary.searchError,
      };
    });
    const match = titleMatcher(keyword);
    return searchAll(sources, keyword, page, {
      isHit: (outcome) => outcome.books.some((book) => match(book.name) === 2),
      timeoutMs: this.timeoutMs,
      concurrency: 3,
      maxConcurrency: 4,
      boostDelayMs: plan && searchBoostDelay(plan.sources),
      deferSource: (source) => intents.get(source.id) === "probe",
      sourceGroup: (source) => {
        try {
          return new URL(source.source.bookSourceUrl).hostname;
        } catch {
          return source.id;
        }
      },
      fetcher: this.fetcher,
      signal,
      onProgress: (progress) =>
        onProgress?.({
          ...progress,
          candidateSources: selected.length,
          skippedSources,
          previewIds: progress.source
            ? undefined
            : scheduled.filter((id) => intents.get(id) === "normal"),
        }),
      runSource: async (source, key, page, options) => {
        const started = performance.now();
        const intent = intents.get(source.id) ?? "normal";
        const work = async (signal: AbortSignal | undefined) => {
          this.source(source.id);
          try {
            if (this.zlibrary && isZlibrary(source.source)) {
              const result = await this.zlibrary.search(key, intent === "probe" ? 1 : page, signal);
              this.quality?.record("novel", source.id, sourceFingerprint(source.source), {
                operation: "search",
                elapsedMs: performance.now() - started,
                ...this.quality.searchEvidence(result.books, (book) => book.title),
              });
              return {
                sourceId: source.id,
                sourceName: source.source.bookSourceName,
                status: "ok" as const,
                elapsedMs: Math.round(performance.now() - started),
                books: result.books.map((book) => ({
                  name: book.title,
                  author: book.author,
                  bookUrl: this.zlibrary!.bookUrl(book.id),
                  coverUrl: book.cover,
                  intro: book.description,
                  kind: [book.format.toUpperCase(), book.language, book.publisher, book.year]
                    .filter(Boolean)
                    .join(" · "),
                  file: {
                    format: book.format,
                    size: book.size,
                    language: book.language,
                    publisher: book.publisher,
                    year: book.year,
                  },
                })),
              };
            }
            return await this.engine.execute<SourceOutcome>(
              "search",
              [source, key, intent === "probe" ? 1 : page],
              signal,
              source.id,
            );
          } catch (error) {
            if (this.zlibrary && isZlibrary(source.source))
              this.quality?.record("novel", source.id, sourceFingerprint(source.source), {
                operation: "search",
                elapsedMs: performance.now() - started,
                errorCode: signal?.aborted
                  ? "CANCELLED"
                  : error instanceof SourceError
                    ? error.code
                    : "NETWORK_ERROR",
              });
            throw error;
          }
        };
        try {
          const result = this.quality
            ? await this.quality.executeSearch(
                "novel",
                source.id,
                intent,
                options.signal,
                this.timeoutMs + 3000,
                work,
                intent === "probe" || page === 1 ? key : undefined,
              )
            : await work(options.signal);
          return { ...result, probe: intent === "probe" };
        } catch (error) {
          if (
            error instanceof AppError &&
            ["SOURCE_ISOLATED", "SOURCE_PROBE_BUSY"].includes(error.code)
          )
            return {
              sourceId: source.id,
              sourceName: source.source.bookSourceName,
              status: "skipped" as const,
              books: [],
              elapsedMs: 0,
              skipReason:
                error.code === "SOURCE_PROBE_BUSY" ? ("busy" as const) : ("isolated" as const),
            };
          return {
            sourceId: source.id,
            sourceName: source.source.bookSourceName,
            status: "error",
            elapsedMs: Math.round(performance.now() - started),
            books: [],
            error: {
              code: error instanceof SourceError ? error.code : "SOURCE_ERROR",
              message: error instanceof Error ? error.message : String(error),
            },
          };
        }
      },
    }).then((result) => ({ ...result, candidateSources: selected.length, skippedSources }));
  }
  async catalog(sourceId: string, bookUrl: string, signal?: AbortSignal) {
    const source = this.source(sourceId);
    if (this.zlibrary && isZlibrary(source.raw)) {
      const book = await this.zlibrary.book(bookUrl, signal);
      return {
        bookUrl,
        tocUrl: bookUrl,
        tocComplete: true,
        tocPages: 0,
        chapters: [],
        file: {
          format: book.format,
          size: book.size,
          language: book.language,
          publisher: book.publisher,
          year: book.year,
        },
      };
    }
    assertDownloadSupported(source.raw);
    const key = this.catalogKey(source, bookUrl);
    const value = await this.engine.execute<Catalog>(
      "catalog",
      [source.raw, bookUrl],
      signal,
      sourceId,
    );
    signal?.throwIfAborted();
    // 目录短时复用于逐章预览，刷新目录仍会重新抓取；规则及登录身份参与缓存键。
    for (const [key, entry] of this.previewCatalogs)
      if (entry.expires <= Date.now()) this.previewCatalogs.delete(key);
    this.previewCatalogs.delete(key);
    this.previewCatalogs.set(key, { value, expires: Date.now() + 60_000 });
    while (this.previewCatalogs.size > 3)
      this.previewCatalogs.delete(this.previewCatalogs.keys().next().value!);
    return value;
  }
  async preview(sourceId: string, bookUrl: string, chapterUrl: string, signal?: AbortSignal) {
    const source = this.source(sourceId);
    assertDownloadSupported(source.raw);
    const hit = this.previewCatalogs.get(this.catalogKey(source, bookUrl));
    const catalog =
      hit && hit.expires > Date.now() ? hit.value : await this.catalog(sourceId, bookUrl, signal);
    const chapter = catalog.chapters.find((chapter) => chapter.url === chapterUrl);
    if (!chapter) throw new AppError("VALIDATION_ERROR", "章节不在当前目录中，请刷新目录后重试");
    const content = await this.engine.execute<string>(
      "chapter",
      [source.raw, chapter, catalog],
      signal,
      sourceId,
    );
    return { chapter, content };
  }
}
