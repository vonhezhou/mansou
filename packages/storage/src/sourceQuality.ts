import type { SecretCodec } from "./secretCodec.js";
import { storageIdentity } from "./encryptedStorage.js";
import type Database from "better-sqlite3";

/** 质量记录与源类型、身份绑定；同步事务保证并发完成的操作不会覆盖计数。 */
export class SourceQualityStorage {
  constructor(
    private readonly db: Database.Database,
    private readonly codec: SecretCodec,
  ) {}

  transaction<T>(work: () => T): T {
    return this.db.transaction(work).immediate();
  }

  acquire(
    kind: string,
    key: string,
    token: string,
    automatic: boolean,
    now: number,
    expires: number,
  ) {
    this.db.prepare("delete from source_search_leases where expires_at <= ?").run(now);
    return (
      this.db
        .prepare(
          `insert or ignore into source_search_leases
      (kind, source_key, token, automatic, expires_at) values (?, ?, ?, ?, ?)`,
        )
        .run(kind, key, token, Number(automatic), expires).changes === 1
    );
  }

  owns(kind: string, key: string, token: string, now: number) {
    return Boolean(
      this.db
        .prepare(
          `select 1 from source_search_leases
      where kind = ? and source_key = ? and token = ? and expires_at > ?`,
        )
        .get(kind, key, token, now),
    );
  }

  release(kind: string, key: string, token: string) {
    this.db
      .prepare("delete from source_search_leases where kind = ? and source_key = ? and token = ?")
      .run(kind, key, token);
  }

  get<T>(kind: string, key: string): T | undefined {
    const row = this.db
      .prepare("select value_json from source_quality where kind = ? and source_key = ?")
      .get(kind, key) as { value_json: string } | undefined;
    return row
      ? this.codec.decrypt<T>(row.value_json, storageIdentity("source_quality", kind, key))
      : undefined;
  }

  update<T>(kind: string, key: string, change: (current: T | undefined) => T | undefined) {
    return this.db
      .transaction(() => {
        const value = change(this.get<T>(kind, key));
        if (value === undefined) return;
        this.db
          .prepare(
            `insert into source_quality(kind, source_key, value_json) values (?, ?, ?)
        on conflict(kind, source_key) do update set value_json = excluded.value_json`,
          )
          .run(kind, key, this.codec.encrypt(value, storageIdentity("source_quality", kind, key)));
        return value;
      })
      .immediate();
  }

  delete(kind: string, key: string) {
    this.db.prepare("delete from source_quality where kind = ? and source_key = ?").run(kind, key);
  }
}
