import { titleMatcher } from "@mansou/contracts";

// 固定三档，逐档保留到达顺序。不修改流式结果、分页数据和搜索缓存。
export function byRelevance<T>(items: T[], rank: (item: T) => number) {
  const exact: T[] = [],
    partial: T[] = [],
    rest: T[] = [];
  for (const item of items) {
    const score = rank(item);
    if (score === 2) exact.push(item);
    else if (score === 1) partial.push(item);
    else rest.push(item);
  }
  return [...exact, ...partial, ...rest];
}

// 每次搜索只为新到的源排序，已展示的书组保持引用，避免重复渲染卡片。
export function titleOrder<T>(keyword: string, title: (item: T) => string) {
  const match = titleMatcher(keyword);
  const rank = (item: T) => match(title(item));
  const cache = new WeakMap<T[], { items: T[]; best: number }>();
  function group(items: T[]) {
    const previous = cache.get(items);
    if (previous) return previous;
    const sorted = byRelevance(items, rank);
    const result = { items: sorted, best: sorted.length ? rank(sorted[0]!) : 0 };
    cache.set(items, result);
    return result;
  }
  return { rank, group };
}
