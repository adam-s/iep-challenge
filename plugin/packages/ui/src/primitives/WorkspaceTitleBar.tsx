/**
 * WorkspaceTitleBar — page header for list + detail workspaces (iter 79a).
 *
 *   ┌─────────────────────────────────────────────────────────────┐
 *   │ [📋]  Title                                  [actions slot] │
 *   │       meta line · count · status…                           │
 *   └─────────────────────────────────────────────────────────────┘
 *
 * The icon-square uses accent-soft bg + accent-strong fg (matches
 * the Avatar treatment). Title uses --ui-text-subtitle. Meta is a
 * flexible ReactNode so the caller can mix text + status badges.
 *
 * Used by every list page's title bar (icon emoji + title + meta)
 * and every detail page's title bar (icon + record name + tone badge).
 */
import type { ReactNode } from "react";

export interface WorkspaceTitleBarProps {
  /** Icon glyph or component rendered in the accent-soft square. */
  readonly icon: ReactNode;
  readonly title: string;
  /** Sub-line under the title. Plain string or composed nodes. */
  readonly meta?: ReactNode;
  /** Right-aligned actions slot (e.g. Export, + Add buttons). */
  readonly actions?: ReactNode;
}

export function WorkspaceTitleBar(props: WorkspaceTitleBarProps): ReactNode {
  return (
    <div
      className="flex flex-wrap items-center gap-3 border-b px-4 py-3"
      style={{
        borderColor: "var(--ui-hairline)",
        background: "var(--ui-surface)",
      }}
      data-workspace-title-bar
    >
      <span
        aria-hidden
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
        style={{
          background: "var(--ui-accent-soft)",
          color: "var(--ui-accent-strong)",
        }}
      >
        {props.icon}
      </span>
      <div className="min-w-0 flex-1">
        <h1
          className="truncate font-semibold leading-tight"
          style={{
            color: "var(--ui-ink)",
            fontSize: "var(--ui-text-subtitle)",
            lineHeight: "var(--ui-text-subtitle-leading)",
            letterSpacing: "var(--ui-tracking-tight)",
          }}
        >
          {props.title}
        </h1>
        {props.meta !== undefined && (
          <div
            className="mt-0.5 flex flex-wrap items-center gap-2"
            style={{
              color: "var(--ui-muted)",
              fontSize: "var(--ui-text-meta)",
            }}
          >
            {props.meta}
          </div>
        )}
      </div>
      {props.actions !== undefined && (
        <div className="flex items-center gap-2">{props.actions}</div>
      )}
    </div>
  );
}
