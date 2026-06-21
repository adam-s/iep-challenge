import type { ReactNode } from "react";

// Section wrapper for one time-bucket of feed rows. The bucket's label
// scales (22pt for the accented "Today", 16pt for the rest); the
// muted variant softens the heading + number to chrome-grey so the
// "Watch" bucket reads as calm by default.
//
// Cycle 79 cloned this wrapper across the five staff feed pages — same
// header tag, same ordered-list border, same per-row top-border
// separator. One source of truth keeps the rhythm in lockstep when the
// list typography shifts.
//
// The Section yields control of row rendering to the caller: it lays
// out the bucket header, the bordered <ol>, and one <li> per row, and
// invokes the caller-provided `renderRow` for each item's content.
// Keeping rendering out of this wrapper lets each persona page project
// rows however it needs (a staff page might inline an actor display
// name; the parent page renders without one).

export interface SectionProps<T> {
  /** Bucket label printed in the header — register-branched. */
  label: string;
  /** Sub-copy beneath the label — calendar-bucket meaning. */
  sub: string;
  /** The bucket's rows, already filtered. Empty list short-circuits to null. */
  items: readonly T[];
  /**
   * Stable React key for a row at index. Each persona page composes
   * its own key from the row's discriminator + an index suffix because
   * the service-level FeedItem doesn't carry a single canonical `id`
   * field (audit_event vs. system_message use different identifiers).
   */
  keyForItem: (item: T, index: number) => string;
  /**
   * Renderable content for one row. Returned as a ReactNode so the
   * caller can pass a FeedRow (the most common case) or any other
   * row primitive without this wrapper having an opinion on the shape.
   */
  renderRow: (item: T, index: number) => ReactNode;
  /**
   * Accent the heading + bump font-size — used on the "Today" bucket
   * so a fresh morning of activity reads bolder than the older buckets.
   */
  accent?: boolean;
  /**
   * Soften the heading color + number — used on the "Watch" bucket so
   * the deep tail reads as calm chrome by default. A non-zero "Watch"
   * count is still visible (the heading is muted, not hidden); the
   * DigestStrip's warn treatment carries the threshold cue.
   */
  muted?: boolean;
}

export function Section<T>({
  label,
  sub,
  items,
  keyForItem,
  renderRow,
  accent,
  muted,
}: SectionProps<T>) {
  if (items.length === 0) return null;
  return (
    <section className="mt-8">
      <header className="flex items-baseline justify-between">
        <div>
          <h2
            className="font-semibold tracking-tight"
            style={{
              fontSize: accent ? 22 : 16,
              color: muted ? "var(--shell-muted)" : "var(--shell-ink)",
            }}
          >
            {label}{" "}
            <span
              className="ml-1 font-mono text-sm"
              style={{ color: "var(--shell-muted)" }}
            >
              ({items.length})
            </span>
          </h2>
          <p
            className="mt-0.5 text-sm"
            style={{ color: "var(--shell-muted)" }}
          >
            {sub}
          </p>
        </div>
      </header>
      <ol
        className="mt-3 overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {items.map((item, i) => (
          <li
            key={keyForItem(item, i)}
            style={{
              borderTop:
                i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            {renderRow(item, i)}
          </li>
        ))}
      </ol>
    </section>
  );
}
