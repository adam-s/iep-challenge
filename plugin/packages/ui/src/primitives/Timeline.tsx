"use client";

/**
 * Timeline — domain-blind vertical-rail timeline primitive.
 *
 * Iter 61. Extracted from plugins/meetings/src/components/
 * StudentJourney.tsx so future plugins (evaluations,
 * progress-monitoring) can render journeys without re-inventing the
 * rail/dot/card markup. The meetings-specific knowledge (which icon
 * maps to which category, which label to show for which gate) stays
 * in the plugin — Timeline just renders the events it's given.
 *
 * Visual contract (vertical, top → bottom):
 *
 *   ●─── May 12     ┌ Notice sent
 *   │                │ 5-day clock started.
 *   │                └────────────────────────
 *   ●─── May 18     ┌ ARD held
 *   │                │ Reached consensus on goals.
 *   ○─── tomorrow   ┌ Sign + finalize
 *
 *  - rail: 1px var(--ui-hairline) line running through the dot column
 *  - dot:  filled accent (complete), accent ring (current),
 *          hairline ring (upcoming), danger ring (overdue) — plus
 *          a soft halo behind "current" so the next step pops
 *  - icon: caller-supplied; falls back to a circle dot when omitted
 *  - card: optional click → onEventClick(event) — caller decides
 *          what to do (open drawer, navigate, etc.)
 *
 * The horizontal companion (statutory-clock view) is
 * StatutoryClockTimeline — different geometry, different use case.
 * Both can coexist.
 */
import type { ComponentType, CSSProperties, ReactNode } from "react";

export type TimelineEventStatus =
  | "complete"
  | "current"
  | "upcoming"
  | "overdue";

export interface TimelineEvent {
  readonly id: string;
  /** ISO 8601; null = "Date pending". */
  readonly at: string | null;
  readonly label: string;
  readonly detail?: string;
  readonly status: TimelineEventStatus;
  /**
   * Optional icon component (lucide-react or any
   * `(props: { size?, strokeWidth? }) => ReactNode`). When omitted,
   * the primitive falls back to a filled circle dot.
   */
  readonly icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
  /** Optional aria-label override (defaults to label). */
  readonly ariaLabel?: string;
}

export interface TimelineProps {
  readonly events: readonly TimelineEvent[];
  /** Optional asOf for relative date computation (defaults to now). */
  readonly asOf?: Date;
  /** When provided, each event card becomes a clickable button. */
  readonly onEventClick?: (event: TimelineEvent) => void;
  /** Optional empty-state message when events is empty. */
  readonly emptyLabel?: string;
}

const MS_PER_DAY = 86_400_000;

const STATUS_TOKENS: Record<
  TimelineEventStatus,
  {
    dotBg: string;
    dotBorder: string;
    dotBorderWidth: number;
    dotIconColor: string;
    labelColor: string;
    dateColor: string;
    haloBg: string | null;
  }
> = {
  complete: {
    dotBg: "var(--ui-accent)",
    dotBorder: "var(--ui-accent)",
    dotBorderWidth: 0,
    dotIconColor: "var(--ui-surface)",
    labelColor: "var(--ui-ink)",
    dateColor: "var(--ui-muted)",
    haloBg: null,
  },
  current: {
    dotBg: "var(--ui-surface)",
    dotBorder: "var(--ui-accent)",
    dotBorderWidth: 2,
    dotIconColor: "var(--ui-accent)",
    labelColor: "var(--ui-accent)",
    dateColor: "var(--ui-accent)",
    haloBg: "var(--ui-accent-soft)",
  },
  overdue: {
    dotBg: "var(--ui-surface)",
    dotBorder: "var(--ui-danger)",
    dotBorderWidth: 2,
    dotIconColor: "var(--ui-danger)",
    labelColor: "var(--ui-danger)",
    dateColor: "var(--ui-danger)",
    haloBg: "var(--ui-danger-soft)",
  },
  upcoming: {
    dotBg: "var(--ui-surface)",
    dotBorder: "var(--ui-hairline)",
    dotBorderWidth: 1,
    dotIconColor: "var(--ui-subtle)",
    labelColor: "var(--ui-muted)",
    dateColor: "var(--ui-subtle)",
    haloBg: null,
  },
};

const DOT_SIZE = 32;
const RAIL_COL_WIDTH = 56;

function formatAbsolute(iso: string | null): string {
  if (iso === null) return "Date pending";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  return new Date(t).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatRelative(iso: string | null, asOf: Date): string | null {
  if (iso === null) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const days = Math.round((t - asOf.getTime()) / MS_PER_DAY);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  const abs = Math.abs(days);
  const suffix = days > 0 ? (s: string) => `in ${s}` : (s: string) => `${s} ago`;
  if (abs < 60) return suffix(`${String(abs)}d`);
  if (abs < 365) return suffix(`${String(Math.round(abs / 30))}mo`);
  const years = Math.round((abs / 365) * 10) / 10;
  const yLabel = years % 1 === 0 ? String(Math.round(years)) : years.toFixed(1);
  return suffix(`${yLabel}y`);
}

export function Timeline(props: TimelineProps): ReactNode {
  const asOf = props.asOf ?? new Date();
  if (props.events.length === 0) {
    return (
      <div
        data-timeline-empty
        className="rounded-md border p-6 text-center"
        style={{
          borderColor: "var(--ui-hairline)",
          background: "var(--ui-canvas-soft)",
          color: "var(--ui-muted)",
          fontSize: "var(--ui-text-body)",
          lineHeight: "var(--ui-text-body-leading)",
        }}
      >
        {props.emptyLabel ?? "No events yet."}
      </div>
    );
  }
  return (
    <ol data-timeline className="relative flex flex-col">
      <span
        aria-hidden
        className="absolute top-0 bottom-0"
        style={{
          left: RAIL_COL_WIDTH / 2 - 0.5,
          width: 1,
          background: "var(--ui-hairline)",
        }}
      />
      {props.events.map((ev, i) => {
        const t = STATUS_TOKENS[ev.status];
        const Icon = ev.icon;
        const isFirst = i === 0;
        const isLast = i === props.events.length - 1;
        const relative = formatRelative(ev.at, asOf);
        const absolute = formatAbsolute(ev.at);
        const cardStyle: CSSProperties = {
          borderColor: "var(--ui-hairline)",
          background: "var(--ui-surface)",
          color: "var(--ui-ink)",
        };
        const cardClasses = props.onEventClick !== undefined
          ? "min-w-0 flex-1 rounded-md border p-3 text-left transition-colors hover:bg-[var(--ui-canvas-soft)] focus:outline-none focus:ring-2 focus:ring-[var(--ui-accent)]"
          : "min-w-0 flex-1 rounded-md border p-3";
        const cardContent = (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <div
                data-timeline-event-label
                className="font-semibold leading-tight"
                style={{
                  color: t.labelColor,
                  fontSize: "var(--ui-text-body)",
                }}
              >
                {ev.label}
              </div>
              <div
                className="shrink-0 tabular-nums"
                style={{
                  color: t.dateColor,
                  fontSize: "var(--ui-text-label)",
                  lineHeight: "var(--ui-text-label-leading)",
                }}
              >
                {absolute}
                {relative !== null ? ` · ${relative}` : ""}
              </div>
            </div>
            {ev.detail !== undefined && (
              <div
                className="mt-1 leading-snug"
                style={{
                  color: "var(--ui-subtle)",
                  fontSize: "var(--ui-text-meta)",
                  lineHeight: "var(--ui-text-meta-leading)",
                }}
              >
                {ev.detail}
              </div>
            )}
            {ev.status === "overdue" && (
              <div
                className="mt-1 inline-block rounded-full px-1.5 py-0.5 font-semibold uppercase"
                style={{
                  background: "var(--ui-danger-soft)",
                  color: "var(--ui-danger)",
                  fontSize: "var(--ui-text-micro)",
                  lineHeight: "var(--ui-text-micro-leading)",
                  letterSpacing: "var(--ui-tracking-eyebrow)",
                }}
              >
                Overdue
              </div>
            )}
          </>
        );
        return (
          <li
            key={ev.id}
            data-timeline-event={ev.id}
            data-timeline-status={ev.status}
            className="relative flex gap-4"
            style={{
              paddingTop: isFirst ? 0 : 12,
              paddingBottom: isLast ? 0 : 12,
            }}
          >
            <div
              className="relative shrink-0"
              style={{ width: RAIL_COL_WIDTH }}
            >
              {t.haloBg !== null && (
                <span
                  aria-hidden
                  className="absolute rounded-full"
                  style={{
                    left: RAIL_COL_WIDTH / 2 - DOT_SIZE / 2 - 4,
                    top: -4,
                    width: DOT_SIZE + 8,
                    height: DOT_SIZE + 8,
                    background: t.haloBg,
                  }}
                />
              )}
              <span
                aria-hidden
                className="relative inline-flex items-center justify-center rounded-full"
                style={{
                  width: DOT_SIZE,
                  height: DOT_SIZE,
                  background: t.dotBg,
                  border: `${String(t.dotBorderWidth)}px solid ${t.dotBorder}`,
                  color: t.dotIconColor,
                  marginLeft: RAIL_COL_WIDTH / 2 - DOT_SIZE / 2,
                }}
              >
                {Icon !== undefined ? (
                  <Icon size={14} strokeWidth={1.75} />
                ) : (
                  <span
                    className="block rounded-full"
                    style={{
                      width: 6,
                      height: 6,
                      background:
                        ev.status === "complete"
                          ? "var(--ui-surface)"
                          : t.dotIconColor,
                    }}
                  />
                )}
              </span>
            </div>
            {props.onEventClick !== undefined ? (
              <button
                type="button"
                onClick={() => props.onEventClick?.(ev)}
                aria-label={ev.ariaLabel ?? ev.label}
                className={cardClasses}
                style={cardStyle}
              >
                {cardContent}
              </button>
            ) : (
              <div className={cardClasses} style={cardStyle}>
                {cardContent}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
