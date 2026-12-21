// 网页排序与服务端质量统计共用同一口径。保留标点，避免 C++ 等书名被合并。
function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/\s+/gu, "");
}

export function titleMatcher(keyword: string) {
  const query = normalize(keyword);
  return (title: string) => {
    if (!query || typeof title !== "string") return 0;
    const value = normalize(title);
    return value === query ? 2 : value.includes(query) ? 1 : 0;
  };
}
