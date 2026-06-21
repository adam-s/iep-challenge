/**
 * EmptyState — placeholder shown when a list/section has nothing.
 *
 * Outlook + Salesforce Health Cloud pattern: a blank surface is
 * informational, not decorative. Every empty state explains WHY
 * it's empty and WHAT to do — never just "No items."
 *
 * Two shapes:
 *   1. Structured (preferred): `title` + `description` + optional
 *      `action` slot, with an optional icon. Renders the full
 *      Outlook anatomy — bold title, muted body, action link.
 *   2. Legacy single-block: pass `children` only. Renders the
 *      original single-line muted-text card so existing callers
 *      don't visually regress while they're migrated.
 *
 * If both `title` and `children` are supplied, `children` is
 * treated as the description body — useful for richer copy that
 * needs inline links.
 */
import type { ComponentType, ReactNode } from "react";
import { Card } from "./Card.js";

export interface EmptyStateProps {
  /** Legacy single-block content. When provided alongside
   *  `title`, treated as the description body. */
  readonly children?: ReactNode;
  /** Bold one-line title — the WHY (e.g. "No meetings yet").
   *  When provided, renders the structured Outlook anatomy. */
  readonly title?: string;
  /** Muted description below the title — the WHAT-to-do
   *  (e.g. "Schedule the first meeting from the title bar."). */
  readonly description?: ReactNode;
  /** Optional action region (a Link / Button) rendered below
   *  the description. Use this for "+ New record" /
   *  "Switch persona" affordances. */
  readonly action?: ReactNode;
  /** Optional Lucide icon component rendered above the title.
   *  Icon only renders when `title` is also present — bare-
   *  child empty states keep the legacy single-block layout. */
  readonly icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
  /** Additional classes appended to the empty-state container. */
  readonly className?: string;
  /** data-* attributes for tests. */
  readonly "data-empty-state"?: string;
}

export function EmptyState(props: EmptyStateProps): ReactNode {
  const Icon = props.icon;
  const isStructured = props.title !== undefined;

  // Legacy single-block layout (no title) — pre-UX5 shape.
  if (!isStructured) {
    const legacyClass = [
      Icon !== undefined
        ? "flex flex-col items-center gap-3 px-4 py-8 text-center text-sm"
        : "px-4 py-6 text-sm",
      props.className,
    ]
      .filter(Boolean)
      .join(" ");
    return (
      <Card
        className={`${legacyClass} text-subtle`}
        data-empty-state={props["data-empty-state"]}
      >
        {Icon !== undefined ? (
          <>
            <span
              aria-hidden
              className="inline-flex h-10 w-10 items-center justify-center rounded-full"
              style={{
                background: "var(--ui-canvas-soft)",
                color: "var(--ui-muted)",
              }}
            >
              <Icon size={20} strokeWidth={1.5} />
            </span>
            <div className="max-w-sm">{props.children}</div>
          </>
        ) : (
          props.children
        )}
      </Card>
    );
  }

  // Structured Outlook anatomy: icon → title → description → action.
  const structuredClass = [
    "flex flex-col items-center gap-2 px-6 py-10 text-center",
    props.className,
  ]
    .filter(Boolean)
    .join(" ");
  const bodyNode = props.description ?? props.children;
  return (
    <Card
      className={structuredClass}
      data-empty-state={props["data-empty-state"]}
    >
      {Icon !== undefined && (
        <span
          aria-hidden
          className="inline-flex h-10 w-10 items-center justify-center rounded-full"
          style={{
            background: "var(--ui-canvas-soft)",
            color: "var(--ui-muted)",
          }}
        >
          <Icon size={20} strokeWidth={1.5} />
        </span>
      )}
      <div
        className="font-semibold text-ink"
        style={{ fontSize: "var(--ui-text-body)" }}
      >
        {props.title}
      </div>
      {bodyNode !== undefined && (
        <div
          className="max-w-md text-muted"
          style={{
            fontSize: "var(--ui-text-meta)",
            lineHeight: "var(--ui-text-meta-leading)",
          }}
        >
          {bodyNode}
        </div>
      )}
      {props.action !== undefined && (
        <div className="mt-1">{props.action}</div>
      )}
    </Card>
  );
}
