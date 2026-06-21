/**
 * InnerTabs — Salesforce-style uppercase secondary-tab strip (iter 79a).
 *
 * Renders under the title bar / stage progress. Active tab gets an
 * accent underline. Each tab can be a button (onClick) or an anchor
 * (href). Optional per-tab count pill (e.g. "ACTIVITY · 24").
 */
import type { ReactNode } from "react";

export interface InnerTabsTab {
  readonly id: string;
  readonly label: string;
  readonly count?: number;
  readonly href?: string;
  readonly onClick?: () => void;
}

export interface InnerTabsProps {
  readonly tabs: readonly InnerTabsTab[];
  readonly activeId: string;
}

export function InnerTabs(props: InnerTabsProps): ReactNode {
  return (
    <div
      className="flex items-center gap-6 border-b px-4"
      style={{
        borderColor: "var(--ui-hairline)",
        background: "var(--ui-surface)",
      }}
      data-inner-tabs
    >
      {props.tabs.map((tab) => (
        <InnerTabsItem
          key={tab.id}
          tab={tab}
          active={tab.id === props.activeId}
        />
      ))}
    </div>
  );
}

function InnerTabsItem(props: {
  tab: InnerTabsTab;
  active: boolean;
}): ReactNode {
  const tab = props.tab;
  const className =
    "relative inline-flex items-center gap-1.5 py-3 font-medium uppercase transition-colors";
  const style = {
    color: props.active ? "var(--ui-ink)" : "var(--ui-muted)",
    fontSize: "var(--ui-text-meta)",
    letterSpacing: "var(--ui-tracking-eyebrow)",
  } as const;
  const inner = (
    <>
      <span>{tab.label}</span>
      {tab.count !== undefined && (
        <span
          className="rounded-full px-1.5 font-medium"
          style={{
            background: "var(--ui-canvas-soft-2)",
            color: "var(--ui-muted)",
            fontSize: "var(--ui-text-label)",
          }}
        >
          {tab.count}
        </span>
      )}
      {props.active && (
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-[2px] bg-accent"
          
        />
      )}
    </>
  );
  if (tab.href !== undefined) {
    return (
      <a
        href={tab.href}
        aria-current={props.active ? "page" : undefined}
        className={className}
        style={style}
      >
        {inner}
      </a>
    );
  }
  return (
    <button
      type="button"
      onClick={tab.onClick}
      aria-current={props.active ? "page" : undefined}
      className={className}
      style={style}
    >
      {inner}
    </button>
  );
}
