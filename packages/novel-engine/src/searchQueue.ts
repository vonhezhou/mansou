// 同一站点串行轮转。首个命中前按间隔增开一个槽位，命中后让在途请求自然结束。
export function runSearchQueue<T>(
  sources: T[],
  options: {
    concurrency: number;
    maxConcurrency?: number;
    boostDelayMs?: number;
    sourceGroup?: (source: T) => string;
    deferSource?: (source: T) => boolean;
    signal?: AbortSignal;
  },
  run: (source: T, index: number) => Promise<boolean>,
): Promise<void> {
  const groups = new Map<string, number[]>();
  sources.forEach((source, index) => {
    const key = options.sourceGroup?.(source) ?? String(index);
    const group = groups.get(key) ?? [];
    group.push(index);
    groups.set(key, group);
  });
  const pending = [...groups.values()];
  const base = options.concurrency;
  const max = Math.min(groups.size, options.maxConcurrency ?? base);
  let active = 0,
    limit = base;
  let found = false,
    stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new Promise<void>((resolve, reject) => {
    function pump() {
      if (stopped) return;
      while (active < limit && pending.length && !options.signal?.aborted) {
        const next = pending.findIndex((group) => !options.deferSource?.(sources[group[0]!]!));
        if (next < 0 && active >= base) break;
        const group = pending.splice(Math.max(0, next), 1)[0]!;
        const index = group.shift()!;
        active++;
        run(sources[index]!, index).then(
          (hit) => {
            active--;
            if (hit) {
              found = true;
              limit = base;
              clearTimeout(timer);
            }
            if (group.length) pending.push(group);
            pump();
          },
          (error) => {
            stopped = true;
            clearTimeout(timer);
            reject(error);
          },
        );
      }
      if (!active) {
        clearTimeout(timer);
        resolve();
      } else if (!timer && !found && limit < max && !options.signal?.aborted) {
        timer = setTimeout(() => {
          timer = undefined;
          limit++;
          pump();
        }, options.boostDelayMs ?? 500);
      }
    }
    pump();
  });
}
