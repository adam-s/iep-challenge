/**
 * ViewsTabs — Salesforce-style browser-tab strip (iter 79a).
 *
 * The same visual strip serves two semantic uses:
 *   - LIST pages: switchable saved views ("All staff", "Recently added")
 *     with an optional "+ View" CTA at the end.
 *   - DETAIL pages: open record tabs with an optional close (✕) glyph
 *     on inactive tabs.
 *
 * The caller picks per-tab whether each is a button (onClick) or an
 * anchor (href). Closable tabs show ✕ when inactive and call onClose.
 */
import type { ReactNode } from "react";

export interface ViewsTabsTab {
  readonly id: string;
  readonly label: string;
  readonly active: boolean;
  readonly href?: string;
  readonly onClick?: () => void;
  readonly closable?: boolean;
  readonly onClose?: () => void;
}

export interface ViewsTabsProps {
  /** Eyebrow label rendered before the tabs (e.g. "Views", "Cases"). */
  readonly label: string;
  readonly tabs: readonly ViewsTabsTab[];
  /** When set, renders a trailing CTA (e.g. "+ View"). */
  readonly newViewLabel?: string;
  readonly onNewView?: () => void;
}

export function ViewsTabs(props: ViewsTabsProps): ReactNode {
  return (
    <div
      className="flex items-center gap-0 border-b px-2 pt-2"
      style={{
        background: "var(--ui-canvas-soft)",
        borderColor: "var(--ui-hairline)",
      }}
      data-views-tabs
    >
      <span
        className="px-2 font-medium uppercase"
        style={{
          color: "var(--ui-muted)",
          fontSize: "var(--ui-text-label)",
          letterSpacing: "var(--ui-tracking-eyebrow)",
        }}
      >
        {props.label}
      </span>
      {props.tabs.map((tab) => (
        <ViewsTabsItem key={tab.id} tab={tab} />
      ))}
      {props.newViewLabel !== undefined && (
        <button
          type="button"
          onClick={props.onNewView}
          className="ml-1 inline-flex items-center px-2 py-1.5"
          style={{
            color: "var(--ui-muted)",
            fontSize: "var(--ui-text-meta)",
          }}
        >
          {props.newViewLabel}
        </button>
      )}
    </div>
  );
}

function ViewsTabsItem(props: { tab: ViewsTabsTab }): ReactNode {
  const tab = props.tab;
  const inner = (
    <>
      <span>{tab.label}</span>
      {tab.closable === true && !tab.active && (
        <span
          aria-hidden
          onClick={
            tab.onClose !== undefined
              ? (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  tab.onClose?.();
                }
              : undefined
          }
          style={{
            color: "var(--ui-subtle)",
            fontSize: "var(--ui-text-label)",
            cursor: tab.onClose !== undefined ? "pointer" : undefined,
          }}
        >
          ✕
        </span>
      )}
    </>
  );
  const style = {
    background: tab.active
      ? "var(--ui-surface)"
      : "var(--ui-canvas-soft-2)",
    borderColor: tab.active ? "var(--ui-hairline)" : "transparent",
    borderTopLeftRadius: "var(--ui-radius-sm)",
    borderTopRightRadius: "var(--ui-radius-sm)",
    color: tab.active ? "var(--ui-ink)" : "var(--ui-muted)",
    fontSize: "var(--ui-text-meta)",
    fontWeight: tab.active ? 600 : 400,
    marginRight: 2,
    marginBottom: -1,
  } as const;
  const className =
    "inline-flex items-center gap-2 border border-b-0 px-3 py-1.5 transition-colors";
  if (tab.href !== undefined) {
    return (
      <a
        href={tab.href}
        aria-current={tab.active ? "page" : undefined}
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
      aria-current={tab.active ? "page" : undefined}
      className={className}
      style={style}
    >
      {inner}
    </button>
  );
}
