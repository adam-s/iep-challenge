import type { ReactNode } from "react";
import { Link } from "@plugin/ui";

/**
 * MeetingStateTimeline — server-render-friendly vertical timeline of a
 * meeting's compliance state.
 *
 * Renders a tree of TimelineNode events:
 *   - Vertical rail on the left
 *   - Colored dot per event (green=done, amber=active, gray=future,
 *     blue-check=terminal, red-cross=denied)
 *   - Indented children for sub-state-machines (each PWN, consent
 *     request, signature ceremony has its own internal lifecycle)
 *   - Past/active/future read as one chronology
 *
 * No interactivity — pure render. Tree comes from the page's data
 * fetcher (MeetingStatePage). New events (e.g., a new PWN sent)
 * extend the tree naturally; no special-casing.
 */

export type TimelineNodeStatus =
  | "done"
  | "active"
  | "future"
  | "denied"
  | "terminal";

export interface TimelineNode {
  readonly id: string;
  /** ISO timestamp; null for future events that haven't happened. */
  readonly timestamp: string | null;
  readonly status: TimelineNodeStatus;
  /** Who took/will-take the action ("Casey Liu", "Pat Rivera", "System"). */
  readonly actor?: string;
  /** Primary label — what happened or will happen. */
  readonly title: string;
  /** Secondary detail — e.g., "5-day clock; 3 days remaining". */
  readonly detail?: string;
  /** Nested events (one level for now; deeper nesting renders the same). */
  readonly children?: readonly TimelineNode[];
  /**
   * Optional call-to-action attached when the viewer IS the actor on
   * an active row. Renders in the right-aligned slot (replacing the
   * "NOW" timestamp) as an accent-colored link. The target href lands
   * the viewer where they can complete the action.
   */
  readonly cta?: {
    readonly label: string;
    readonly href: string;
  };
  /**
   * F4: cross-artifact dependency arrows. When a row is blocked
   * by one or more sibling rows (e.g. a PWN draft blocked by a
   * consent denial, an adjournment blocked by a stuck signer),
   * list the blocker row ids here. The renderer surfaces a
   * "Blocked by: <blocker title>" line so the chart is honest
   * about the causal chain instead of just showing the blocked
   * row as `future` with no explanation.
   */
  readonly blockedBy?: ReadonlyArray<{
    readonly nodeId: string;
    readonly reason: string;
  }>;
}

/* ── visual encoding ───────────────────────────────────────────── */

interface DotSpec {
  readonly fill: string;
  readonly ring: string;
  readonly glyph?: string; // optional inline glyph (e.g., ✓ / ✗ / ◐)
}

const DOT: Record<TimelineNodeStatus, DotSpec> = {
  done: { fill: "var(--ui-success)", ring: "var(--ui-success-soft-border)" },
  active: {
    fill: "var(--ui-warn)",
    ring: "var(--ui-warn-soft-border)",
    glyph: "◐",
  },
  future: {
    fill: "var(--ui-canvas)",
    ring: "var(--ui-hairline)",
    glyph: "○",
  },
  terminal: {
    fill: "var(--ui-accent)",
    ring: "var(--ui-accent-soft-border)",
    glyph: "✓",
  },
  denied: {
    fill: "var(--ui-danger)",
    ring: "var(--ui-danger-soft-border)",
    glyph: "✗",
  },
};

const TEXT_TONE: Record<TimelineNodeStatus, string> = {
  done: "text-ink",
  active: "text-ink",
  future: "text-muted",
  terminal: "text-ink",
  denied: "text-ink",
};

function formatTimestamp(iso: string | null): string {
  if (iso === null) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = Date.now();
  const dayMs = 86_400_000;
  const sameDay =
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() ===
    new Date().setHours(0, 0, 0, 0);
  if (sameDay) {
    return `Today ${d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    })}`;
  }
  const ageDays = Math.floor((now - d.getTime()) / dayMs);
  if (ageDays > 0 && ageDays < 7) {
    return `${ageDays}d ago · ${d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    })}`;
  }
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/* ── render ────────────────────────────────────────────────────── */

interface RowProps {
  readonly node: TimelineNode;
  readonly indent: number;
  /** True iff this is the last sibling at its level — controls the
   *  rail bottom-cap so we don't draw a connector below a leaf. */
  readonly isLast: boolean;
}

function TimelineRow({ node, indent, isLast }: RowProps): ReactNode {
  const dot = DOT[node.status];
  const indentPx = indent * 24;
  return (
    <li
      data-timeline-row
      data-row-id={node.id}
      data-status={node.status}
      data-indent={indent}
      className="relative"
      style={{ paddingLeft: `${String(indentPx)}px` }}
    >
      {/* Vertical rail spanning the row height — colored hairline
          (full width unless this is the last sibling at its level
          AND has no children). */}
      <span
        aria-hidden
        className="absolute top-0 bottom-0 w-px"
        style={{
          left: `${String(indentPx + 9)}px`,
          background:
            isLast && (node.children === undefined || node.children.length === 0)
              ? "transparent"
              : "var(--ui-hairline)",
        }}
      />

      <div className="flex items-start gap-3 py-1.5">
        {/* Dot — colored circle aligned with the rail. */}
        <span
          aria-hidden
          className="relative z-10 mt-[3px] inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2"
          style={{
            background: dot.fill,
            borderColor: dot.ring,
            color: "var(--ui-surface)",
            fontSize: "var(--ui-text-label)",
            fontWeight: 700,
            lineHeight: 1,
          }}
        >
          {dot.glyph ?? ""}
        </span>

        {/* Strict two-line slot. Line 1: title + right-aligned
            timestamp. Line 2: actor + detail (muted). Empty line-2
            collapses (no whitespace reserved). */}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-3">
            <span
              className={`min-w-0 truncate text-body font-medium ${TEXT_TONE[node.status]}`}
            >
              {node.title}
            </span>
            {node.cta !== undefined ? (
              // Action takes the slot — "Sign →" / "Acknowledge →" /
              // "Decide →" — instead of the "NOW" timestamp. The
              // time-context for the action still appears in the
              // detail line below ("3 of 5 days remaining" etc.).
              <Link
                href={node.cta.href}
                className="ml-auto whitespace-nowrap text-meta font-medium text-accent"
              >
                {node.cta.label}
              </Link>
            ) : (
              <span className="ml-auto whitespace-nowrap text-meta text-subtle tabular-nums">
                {node.status === "active" && node.timestamp === null
                  ? "NOW"
                  : node.timestamp !== null
                    ? formatTimestamp(node.timestamp)
                    : ""}
              </span>
            )}
          </div>
          {(node.actor !== undefined || node.detail !== undefined) && (
            <div className="mt-0.5 truncate text-meta text-muted">
              {[node.actor, node.detail].filter((s) => s !== undefined).join(" · ")}
            </div>
          )}
          {node.blockedBy !== undefined && node.blockedBy.length > 0 && (
            <ul className="mt-1 flex flex-col gap-0.5">
              {node.blockedBy.map((b, i) => (
                <li
                  key={`${node.id}:blockedBy:${String(i)}`}
                  className="flex items-center gap-1.5 text-label"
                  style={{ color: "var(--ui-danger)" }}
                >
                  <span
                    aria-hidden
                    className="inline-block h-px w-3"
                    style={{
                      borderTop: "1px dashed var(--ui-danger)",
                    }}
                  />
                  <span className="font-medium uppercase tracking-eyebrow">
                    Blocked by
                  </span>
                  <span className="text-muted">{b.reason}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {node.children !== undefined && node.children.length > 0 && (
        <ol className="mt-0">
          {node.children.map((child, i) => (
            <TimelineRow
              key={child.id}
              node={child}
              indent={indent + 1}
              isLast={i === (node.children?.length ?? 0) - 1}
            />
          ))}
        </ol>
      )}
    </li>
  );
}

export interface MeetingStateTimelineProps {
  readonly nodes: readonly TimelineNode[];
}

export function MeetingStateTimeline({
  nodes,
}: MeetingStateTimelineProps): ReactNode {
  return (
    <ol
      data-meeting-state-timeline
      className="flex flex-col rounded-md border border-hairline bg-surface px-4 py-3"
    >
      {nodes.map((node, i) => (
        <TimelineRow
          key={node.id}
          node={node}
          indent={0}
          isLast={i === nodes.length - 1}
        />
      ))}
    </ol>
  );
}
