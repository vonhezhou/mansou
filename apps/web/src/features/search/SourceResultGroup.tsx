import { useId, type ReactNode } from "react";
import { Icon } from "../../app/Icon.js";

export function SourceResultGroup({
  sourceKey,
  sourceName,
  status,
  collapsed,
  onToggle,
  children,
}: {
  sourceKey: string;
  sourceName: string;
  status: ReactNode;
  collapsed: boolean;
  onToggle: (key: string) => void;
  children: ReactNode;
}) {
  const contentId = useId();
  return (
    <section className="aggregate-source">
      <header>
        <h3 className="source-result-heading">
          <button
            type="button"
            className="source-result-toggle"
            aria-expanded={!collapsed}
            aria-controls={contentId}
            aria-label={`${collapsed ? "展开" : "收起"}${sourceName}的搜索结果`}
            onClick={() => onToggle(sourceKey)}
          >
            <span className="section-identity">
              <span className="source-avatar" aria-hidden="true">
                {sourceName.slice(0, 1)}
              </span>
              <span>{sourceName}</span>
            </span>
            <span className="source-result-chevron" data-expanded={!collapsed}>
              <Icon name="chevron" size={16} />
            </span>
          </button>
        </h3>
        <span className="muted">{status}</span>
      </header>
      <div id={contentId} hidden={collapsed}>
        {!collapsed && children}
      </div>
    </section>
  );
}
