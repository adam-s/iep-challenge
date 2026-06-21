/**
 * ActivityCard — single Post card primitive (M4).
 *
 * Used by every feed-rendering surface in the app:
 *   - `/students/:id` Feed tab — per-student conversation
 *   - `/` homepage — viewer-scope cross-student stream
 *   - `/feed` thread list + detail — messaging surface
 *   - `/meetings/:id/audit` — narrative audit page
 *
 * Pure presentational. Single Post, single responsibility.
 * The composer + the list-shell + the filter-bar that the
 * deleted ActivityFeed bundled together are now caller
 * concerns — each surface owns its own composer and list
 * frame because those choices are surface-specific (the
 * homepage has no composer; the per-student Feed tab has a
 * 3-mode composer; the messaging inbox has reply-only).
 *
 * Anatomy:
 *   - left: 32px avatar circle (initials) or system icon
 *   - top row: author label + role + kind chip + timestamp
 *   - eyebrow summary line (optional)
 *   - body text
 *   - citation footer (statute / regulation chips)
 *   - drill-link arrow (when drillRoute is set)
 */
import type { ReactNode } from "react";

export type ActivityCardTone =
  | "neutral"
  | "accent"
  | "success"
  | "warn"
  | "danger"
  | "info";

export interface ActivityCardProps {
  /** Stable id for React keys at the call site (not rendered). */
  readonly id: string;
  /** Display label for the author — resolved person name or
   *  a system label like "Casework system". */
  readonly authorName: string;
  /** Optional role line below the author name —
   *  "case manager", "automation", "family". */
  readonly authorRole?: string;
  /** ISO timestamp of the event / post. */
  readonly at: string;
  /** Short uppercase kind chip — "MEETING", "DECISION",
   *  "PWN", "MESSAGE". Optional; omit for pure system
   *  posts where the tone alone carries the signal. */
  readonly kind?: string;
  /** Visual tone — drives the kind chip background. */
  readonly tone?: ActivityCardTone;
  /** Eyebrow line above the body — "Notice of meeting sent
   *  to family". */
  readonly summary?: string;
  /** Main body content. Sentence-shaped string or
   *  arbitrary ReactNode. */
  readonly body: ReactNode;
  /** Statute / regulation citations rendered as small chips
   *  at the bottom. */
  readonly citations?: readonly string[];
  /** Route the whole card drills into when clicked / when
   *  the trailing arrow is followed. */
  readonly drillRoute?: string;
  /** When true, render the card with a soft highlighted
   *  background — for pinned / new-arrival surfaces. */
  readonly pinned?: boolean;
}

export function ActivityCard(props: ActivityCardProps): ReactNode {
  const hasDrill = props.drillRoute !== undefined;
  const tone: ActivityCardTone = props.tone ?? "neutral";
  return (
    <li
      data-activity-card
      className="flex gap-3 border p-3"
      style={{
        background: props.pinned === true
          ? "var(--ui-canvas-soft-1)"
          : "var(--ui-surface)",
        borderColor: "var(--ui-hairline)",
        borderRadius: "var(--ui-radius-md)",
      }}
    >
      <span
        aria-hidden
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-semibold"
        style={{
          background: "var(--ui-canvas-soft-2)",
          color: "var(--ui-ink-soft)",
          fontSize: "var(--ui-text-label)",
        }}
      >
        {initialsFromName(props.authorName)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <span
              className="truncate font-semibold"
              style={{
                color: "var(--ui-ink)",
                fontSize: "var(--ui-text-body)",
              }}
            >
              {props.authorName}
            </span>
            {props.kind !== undefined && (
              <KindChip kind={props.kind} tone={tone} />
            )}
            {props.authorRole !== undefined && (
              <span
                style={{
                  color: "var(--ui-muted)",
                  fontSize: "var(--ui-text-label)",
                }}
              >
                · {props.authorRole}
              </span>
            )}
          </div>
          <span
            className="shrink-0"
            style={{
              color: "var(--ui-muted)",
              fontSize: "var(--ui-text-label)",
              fontVariantNumeric: "tabular-nums",
            }}
            title={props.at}
          >
            {formatRelative(props.at)}
          </span>
        </div>
        {props.summary !== undefined && (
          <div
            className="mt-0.5"
            style={{
              color: "var(--ui-muted)",
              fontSize: "var(--ui-text-meta)",
            }}
          >
            {props.summary}
          </div>
        )}
        <div
          className="mt-1.5"
          style={{
            color: "var(--ui-ink)",
            fontSize: "var(--ui-text-body)",
            lineHeight: "var(--ui-text-body-leading)",
          }}
        >
          {props.body}
        </div>
        {props.citations !== undefined && props.citations.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {props.citations.map((c) => (
              <span
                key={c}
                className="inline-flex items-center rounded-sm px-1.5 py-0.5"
                style={{
                  background: "var(--ui-canvas-soft-2)",
                  color: "var(--ui-muted)",
                  fontSize: "var(--ui-text-label)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {c}
              </span>
            ))}
          </div>
        )}
        {hasDrill && (
          <div className="mt-2">
            <a
              href={props.drillRoute}
              className="inline-flex items-center font-medium"
              style={{
                color: "var(--ui-accent-strong)",
                fontSize: "var(--ui-text-meta)",
              }}
            >
              Open →
            </a>
          </div>
        )}
      </div>
    </li>
  );
}

function KindChip(props: {
  kind: string;
  tone: ActivityCardTone;
}): ReactNode {
  const { background, color } = toneStyles(props.tone);
  return (
    <span
      className="rounded-sm px-1 py-px font-medium uppercase"
      style={{
        background,
        color,
        fontSize: 9,
        letterSpacing: "0.06em",
      }}
    >
      {props.kind}
    </span>
  );
}

function toneStyles(tone: ActivityCardTone): {
  background: string;
  color: string;
} {
  switch (tone) {
    case "accent":
      return {
        background: "var(--ui-accent-soft)",
        color: "var(--ui-accent-strong)",
      };
    case "success":
      return {
        background: "var(--ui-success-soft)",
        color: "var(--ui-success-strong)",
      };
    case "warn":
      return {
        background: "var(--ui-warn-soft)",
        color: "var(--ui-warn-strong)",
      };
    case "danger":
      return {
        background: "var(--ui-danger-soft)",
        color: "var(--ui-danger-strong)",
      };
    case "info":
      return {
        background: "var(--ui-accent-soft)",
        color: "var(--ui-info)",
      };
    case "neutral":
    default:
      return {
        background: "var(--ui-canvas-soft-2)",
        color: "var(--ui-muted)",
      };
  }
}

function initialsFromName(name: string): string {
  const parts = name.replace(/\([^)]*\)/g, "").trim().split(/\s+/);
  if (parts.length === 0 || parts[0]?.length === 0) return "··";
  if (parts.length === 1)
    return (parts[0] ?? "").slice(0, 2).toUpperCase();
  return (
    (parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")
  ).toUpperCase();
}

/** Relative time: "just now", "5m ago", "2h ago", "3d ago", "Jan 14". */
function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return iso;
  const now = Date.now();
  const diff = Math.floor((now - then) / 1000);
  if (diff < 30) return "just now";
  if (diff < 60) return `${String(diff)}s ago`;
  if (diff < 3600) return `${String(Math.floor(diff / 60))}m ago`;
  if (diff < 86400) return `${String(Math.floor(diff / 3600))}h ago`;
  if (diff < 86400 * 7) return `${String(Math.floor(diff / 86400))}d ago`;
  const d = new Date(then);
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${months[d.getMonth()] ?? ""} ${String(d.getDate())}`;
}
