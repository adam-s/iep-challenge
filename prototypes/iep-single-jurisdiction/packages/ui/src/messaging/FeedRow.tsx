import { ArrowRightIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../lib/cn";
import { AudiencePill } from "./AudiencePill";
import { CountdownChip } from "./CountdownChip";
import { ThreadJustification } from "./ThreadJustification";
import type {
  EventFeedRow,
  FeedRowItem,
  MessagingFeedRow,
} from "./types";

// FeedRow — the row primitive for the action-needed feed surface.
//
// Lifted from prototypes/iep-messaging/src/components/feed/FeedRow.tsx
// (plus EventRowBody + MessagingRowBody, consolidated into one file —
// the prototype's three-file split was an artifact of fixture-based
// development, not a structural boundary). The row is kind-aware: it
// branches on `row.kind` and renders an event body or a messaging body.
//
// Visual chrome translated from the prototype's `border-zinc-*` defaults
// to the design-system surface + status tokens so the row stays in tune
// with the rest of @iep/ui.

export interface FeedRowProps {
  row: FeedRowItem;
  /**
   * Called when the action button is clicked. The button label is taken
   * from `row.verb`. When absent, the action renders as a non-interactive
   * span (useful for the auditor's read-only surface).
   */
  onAction?: (row: FeedRowItem) => void;
  /**
   * Inline tag rendered next to the counterparty name on messaging rows.
   * Typically a `<KindChip>` naming the thread kind ("1:1", "Plan team",
   * "Eval team", "District") — distinct from the AudiencePill, which
   * answers "who can see this" rather than "what kind of conversation".
   *
   * Ignored on event rows: the SIGN/PWN/BRIEF tag already carries the
   * kind signal there.
   */
  kindChip?: React.ReactNode;
  /**
   * Muted second line rendered beneath the counterparty header on
   * messaging rows. Used for role breakdowns ("3 guardians · 2
   * teachers"), guardian descriptors ("Guardian"/"Guardians"), or
   * audience-kinds lists on district announcements — the work
   * `services.messages.resolveCounterparty.subtitle` does.
   *
   * Ignored on event rows.
   */
  subtitleLine?: React.ReactNode;
  className?: string;
}

export function FeedRow({
  row,
  onAction,
  kindChip,
  subtitleLine,
  className,
}: FeedRowProps) {
  const handle = onAction ? () => onAction(row) : undefined;
  return (
    <div
      data-feed-row={row.kind}
      className={cn(
        "group relative flex items-stretch gap-3 border-l-2 border-border-hairline py-3 pl-4 pr-3",
        "hover:border-border-default",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        {row.kind === "event" ? (
          <EventRowBody row={row} />
        ) : (
          <MessagingRowBody
            row={row}
            kindChip={kindChip}
            subtitleLine={subtitleLine}
          />
        )}
      </div>
      <div className="flex shrink-0 items-start">
        {handle ? (
          <button
            type="button"
            onClick={handle}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border border-border-default bg-bg-surface",
              "px-2.5 py-1 text-label font-medium text-fg-default",
              "hover:border-fg-muted hover:text-fg-default",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus",
            )}
          >
            {row.verb}
            <ArrowRightIcon className="size-3" aria-hidden />
          </button>
        ) : (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md border border-border-hairline bg-bg-surface",
              "px-2.5 py-1 text-label font-medium text-fg-muted",
            )}
          >
            {row.verb}
            <ArrowRightIcon className="size-3" aria-hidden />
          </span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Event body — for state-machine event rows (signatures, acks, briefings).
// ---------------------------------------------------------------------------

const EVENT_TAG_CLASSES: Record<string, string> = {
  PWN: "bg-status-info-surface text-status-info-fg",
  SIGN: "bg-status-warning-surface text-status-warning-fg",
  BRIEF: "bg-bg-surface-muted text-fg-default",
};

function EventRowBody({ row }: { row: EventFeedRow }) {
  const isSign = row.tag === "SIGN";
  const tagClass = EVENT_TAG_CLASSES[row.tag] ?? "bg-bg-surface-muted text-fg-default";
  const translationLabel = row.translationLanguageLabel
    ? `${row.translationLanguageLabel} translation: pending`
    : "Translation: pending";
  return (
    <div className="flex items-start gap-3">
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded px-1.5 py-0.5",
          "font-mono text-micro uppercase tracking-wider",
          tagClass,
        )}
      >
        {row.tag}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-medium text-fg-default">
            {row.student.displayName}
          </span>
          <span className="text-fg-muted">·</span>
          <span className="text-fg-default">{row.verbLabel}</span>
          <AudiencePill audience={row.audience} className="ml-auto" />
        </div>
        <p className="mt-0.5 text-body text-fg-muted">{row.detail}</p>
        {(row.deadlineAbsolute || row.daysOutstanding != null) ? (
          <p className="mt-0.5 font-mono text-label text-fg-muted">
            {row.deadlineAbsolute ? (
              <>
                {isSign ? "Sign-by " : "Send-by "}
                <span className="text-fg-default">{row.deadlineAbsolute}</span>
                {row.deadlineRubric ? (
                  <span className="text-fg-subtle">
                    {" "}
                    ({row.deadlineRubric})
                  </span>
                ) : null}
              </>
            ) : null}
            {row.daysOutstanding != null ? (
              <span className="text-fg-muted">
                {row.daysOutstanding} days outstanding
              </span>
            ) : null}
          </p>
        ) : null}
        {row.translationPending ? (
          <p className="mt-0.5 text-label text-fg-muted">
            <span className="text-fg-default">{translationLabel}</span>
          </p>
        ) : null}
        <ThreadJustification text={row.justification} className="mt-1.5" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Messaging body — for thread-activity rows (mentions, replies, ARD prep).
// ---------------------------------------------------------------------------

function MessagingRowBody({
  row,
  kindChip,
  subtitleLine,
}: {
  row: MessagingFeedRow;
  kindChip?: React.ReactNode;
  subtitleLine?: React.ReactNode;
}) {
  const translationLabel = row.translationLanguageLabel
    ? `${row.translationLanguageLabel} translation: pending`
    : "Translation: pending";
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden
        className="mt-1 size-2 shrink-0 rounded-full bg-fg-subtle"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-medium text-fg-default">
            {row.student.displayName}
          </span>
          <span className="text-fg-muted">·</span>
          <span className="text-fg-default">{row.subject}</span>
          {kindChip ? <span className="ml-0.5">{kindChip}</span> : null}
          {row.meetingCountdownSchoolDays != null ? (
            <CountdownChip
              schoolDaysOut={row.meetingCountdownSchoolDays}
              className="ml-1"
            />
          ) : null}
          <AudiencePill audience={row.audience} className="ml-auto" />
        </div>
        {subtitleLine ? (
          <p className="mt-0.5 text-label text-fg-muted">{subtitleLine}</p>
        ) : null}
        <p className="mt-0.5 text-body text-fg-muted">{row.preview}</p>
        <p className="mt-0.5 font-mono text-label text-fg-muted">
          {row.lastActivityAbsolute}
          {row.unreadCount > 0 ? (
            <>
              <span className="mx-1.5">·</span>
              <span className="text-fg-default">{row.unreadCount} new</span>
            </>
          ) : null}
          {row.translationPending ? (
            <>
              <span className="mx-1.5">·</span>
              <span className="text-fg-default">{translationLabel}</span>
            </>
          ) : null}
        </p>
        <ThreadJustification text={row.justification} className="mt-1.5" />
      </div>
    </div>
  );
}
