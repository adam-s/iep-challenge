import { ArrowRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

// One row of a persona Feed surface — icon + title + (optional) detail +
// (optional) student subject + (optional) attribution + relative-time
// pill. Renders as a Next.js Link when `href` is set; falls through to
// a quiet, non-interactive div otherwise so the row still reads as a
// useful "this happened" signal even when no detail surface exists yet.
//
// Cycle 79 cloned this row across the five staff feed pages — same
// 8x8 icon plate, same flex layout, same arrow-glyph affordance on
// the right edge — and a near-twin landed on /parent/feed (without the
// arrow glyph, family-side typography). One source of truth keeps the
// row in lockstep when the cockpit's affordance vocabulary shifts.
//
// Note: there is already an @iep/ui/messaging/FeedRow primitive in the
// shared package — that one is the inbox row (last-message preview +
// unread chip). This component is the feed-page row (audit-event + system
// message activity rail). The two have different jobs and different
// shapes; the naming overlap is fine because the import path
// disambiguates ("components/feed/FeedRow" vs.
// "@iep/ui/messaging/FeedRow").

export interface FeedRowProps {
  /** Icon glyph for the left plate. Resolved by the caller. */
  Icon: LucideIcon;
  /** Row title — staff-voice verb sentence or family-voice prose. */
  title: string;
  /** Pre-formatted relative time pill — e.g. "2h ago", "yesterday", "today". */
  at: string;
  /**
   * Click-through target. When null the row renders as a non-interactive
   * div so the information is still visible — useful when the persona
   * has no detail surface for the resource yet.
   */
  href?: string | null;
  /**
   * Soft accent for the "Today" bucket — soft-indigo background on the
   * row, indigo on the icon plate. The other buckets render in neutral
   * chrome.
   */
  accent?: boolean;
  /**
   * Optional second-line detail. Family feed uses a string body for the
   * system-message body; the auditor feed uses a richer ReactNode (a
   * forensic resource pointer with kind + truncated id + student id).
   */
  detail?: ReactNode | null;
  /** Optional student-subject line — used by staff feeds when scoped to a child. */
  studentDisplay?: string | null;
  /**
   * Optional attribution chip — used by staff feeds to surface the
   * actor's display name ("From Mr. Reyes"). May be a string for plain
   * text, or a ReactNode for custom rendering (e.g. an auditor's
   * `<Link>` to the actor drilldown).
   */
  attribution?: ReactNode | null;
  /**
   * Optional system-message marker — used by staff feeds to render a
   * "System" / "System message" pill after the time tag, distinguishing
   * a system-origin row from a human-authored audit event.
   */
  systemMarker?: ReactNode | null;
}

export function FeedRow({
  Icon,
  title,
  at,
  href,
  accent,
  detail,
  studentDisplay,
  attribution,
  systemMarker,
}: FeedRowProps) {
  const body = (
    <div
      className="px-4 py-3.5 md:px-5"
      style={{ background: accent ? "#fafaff" : "transparent" }}
    >
      <div className="flex items-start gap-3 md:gap-4">
        <div
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
          style={{
            background: accent ? "#eef0fb" : "#f4f4f7",
            color: accent ? "var(--shell-accent)" : "var(--shell-ink)",
          }}
        >
          <Icon size={15} strokeWidth={1.75} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h3
              className="text-[15px] font-medium leading-snug"
              style={{ color: "var(--shell-ink)" }}
            >
              {title}
            </h3>
          </div>
          {detail ? (
            <p
              className="mt-0.5 text-sm leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              {detail}
            </p>
          ) : null}
          {studentDisplay ? (
            <p
              className="mt-0.5 text-sm leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              {studentDisplay}
            </p>
          ) : null}
          <div
            className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            <span
              className="font-mono tabular-nums"
              style={{ color: "var(--shell-ink)" }}
            >
              {at}
            </span>
            {attribution ? (
              <>
                <span>·</span>
                <span>{attribution}</span>
              </>
            ) : null}
            {systemMarker ? (
              <>
                <span>·</span>
                <span>{systemMarker}</span>
              </>
            ) : null}
          </div>
        </div>
        {href ? (
          <div className="hidden shrink-0 items-center md:flex">
            <ArrowRight
              size={13}
              strokeWidth={2}
              style={{ color: "var(--shell-accent)" }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );

  if (!href) {
    return body;
  }
  return (
    <Link href={href} className="block transition-colors hover:bg-[#fafaff]">
      {body}
    </Link>
  );
}
