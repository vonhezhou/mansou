import { useCallback, useEffect, useState } from "react";

export function useSourceCollapse(queryKey: string, sourceKeys: string[]) {
  const [state, setState] = useState<{ collapsed: boolean; overrides: Map<string, boolean> }>({
    collapsed: false,
    overrides: new Map(),
  });
  useEffect(() => setState({ collapsed: false, overrides: new Map() }), [queryKey]);
  const isCollapsed = (key: string) => state.overrides.get(key) ?? state.collapsed;
  const allCollapsed = sourceKeys.length > 0 && sourceKeys.every(isCollapsed);
  const toggleSource = useCallback((key: string) => {
    setState((current) => ({
      ...current,
      overrides: new Map(current.overrides).set(
        key,
        !(current.overrides.get(key) ?? current.collapsed),
      ),
    }));
  }, []);
  // 全部收起同时影响尚未返回的源，避免流式结果重新撑开列表。
  const toggleAll = () => setState({ collapsed: !allCollapsed, overrides: new Map() });
  return { isCollapsed, allCollapsed, toggleSource, toggleAll };
}
