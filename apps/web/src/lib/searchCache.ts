// 仅保留当前页面、当前源配置下的近期结果，命中也始终发起新搜索。
export class SearchCache<T> {
  private readonly entries = new Map<string, { value: T; expires: number }>();

  get(key: string) {
    const entry = this.entries.get(key);
    if (entry && Date.now() < entry.expires) return entry.value;
    this.entries.delete(key);
  }

  set(key: string, value?: T) {
    this.entries.delete(key);
    if (value === undefined) return;
    if (this.entries.size >= 5) this.entries.delete(this.entries.keys().next().value!);
    this.entries.set(key, { value, expires: Date.now() + 60_000 });
  }
}
