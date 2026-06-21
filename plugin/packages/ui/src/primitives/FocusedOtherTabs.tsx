/**
 * FocusedOtherTabs — Outlook's "Focused / Other" toggle (iter 79g).
 *
 * Two-pill row inside the mail-list pane header. Each tab is a real
 * `<a>` (server-component-friendly); the active tab gets the accent
 * underline.
 */
import type { ReactNode } from "react";
import { Link } from "../Link.js";

export interface FocusedOtherTab {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly count?: number;
}

export interface FocusedOtherTabsProps {
  readonly tabs: readonly FocusedOtherTab[];
  readonly activeId: string;
}

export function FocusedOtherTabs(props: FocusedOtherTabsProps): ReactNode {
  return (
    <div
      data-focused-other-tabs="true"
      className="flex items-center gap-1 px-4 py-2"
    >
      {props.tabs.map((tab) => {
        const isActive = tab.id === props.activeId;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            data-active={isActive ? "true" : undefined}
            className="inline-flex items-baseline gap-1.5 px-3 py-1.5 no-underline"
            style={{
              fontSize: "var(--ui-text-body)",
              fontWeight: 500,
              color: isActive ? "var(--ui-ink)" : "var(--ui-muted)",
              borderBottom: isActive
                ? "2px solid var(--ui-accent)"
                : "2px solid transparent",
            }}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && tab.count > 0 && (
              <span
                className="tabular-nums"
                style={{
                  color: "var(--ui-subtle)",
                  fontSize: "var(--ui-text-meta)",
                }}
              >
                {tab.count}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
