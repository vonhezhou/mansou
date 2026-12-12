import type { SecretCodec } from "./secretCodec.js";
import { storageIdentity } from "./encryptedStorage.js";
import type Database from "better-sqlite3";

type Kind = "source" | "subscription" | "task" | "plan" | "session";

/** 小说状态独立存储；规则和下载计划保留快照，不随订阅刷新改变。 */
export class NovelStorage {
  constructor(
    private readonly db: Database.Database,
    private readonly codec: SecretCodec,
  ) {}
  list<T>(kind: Kind): T[] {
    return (
      this.db
        .prepare("select id, value_json from novel_records where kind = ? order by rowid")
        .all(kind) as Array<{ id: string; value_json: string }>
    ).map((row) =>
      this.codec.decrypt<T>(row.value_json, storageIdentity("novel_records", kind, row.id)),
    );
  }
  get<T>(kind: Kind, id: string): T | undefined {
    const row = this.db
      .prepare("select value_json from novel_records where kind = ? and id = ?")
      .get(kind, id) as { value_json: string } | undefined;
    return row
      ? this.codec.decrypt<T>(row.value_json, storageIdentity("novel_records", kind, id))
      : undefined;
  }
  save(kind: Kind, id: string, value: unknown) {
    this.db
      .prepare(
        "insert into novel_records(kind, id, value_json) values (?, ?, ?) on conflict(kind, id) do update set value_json = excluded.value_json",
      )
      .run(kind, id, this.codec.encrypt(value, storageIdentity("novel_records", kind, id)));
  }
  delete(kind: Kind, id: string) {
    this.db.prepare("delete from novel_records where kind = ? and id = ?").run(kind, id);
  }
  transaction(work: () => void) {
    this.db.transaction(work)();
  }
}
