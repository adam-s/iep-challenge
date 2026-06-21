import {
  formatAbsolute,
  senderFallback,
  verbKindToEyebrow,
} from "../../lib/messaging-helpers";

// Per-message JSX row for a staff-voice thread-detail surface.
//
// Lifted verbatim from the byte-identical clones at:
//   /case-manager/messages/[threadId]
//   /teacher/messages/[threadId]
//   /specialist/messages/[threadId]
//   /admin/messages/[threadId]
//   /audit/messages/[threadId]
//
// Audience-agnostic on the row primitive: callers pass `register` so
// the senderFallback strings ("Team member" vs "Someone on the team")
// stay coherent with the surrounding surface's voice. The eyebrow for
// system messages comes from verbKindToEyebrow (staff voice) — the
// family-voice eyebrow set lives on /parent/messages/[threadId] in its
// own systemMessageEyebrow function, deliberately not consolidated
// here because the prose vs. chip-tag voice registers diverge enough
// to make a single helper noisier than two.
//
// Three branches:
//   1. Soft-deleted row → tombstone placeholder with the deletion date.
//      Every reader (CM, teacher, specialist, admin, auditor, family)
//      sees the tombstone so the audit ledger reads truthfully without
//      exposing the original body.
//   2. System-originated row → eyebrow ("PWN delivered", "REED
//      complete", …) + body + absolute timestamp. The eyebrow falls
//      back to senderFallback("staff", "system") when no verb kind is
//      present (legacy rows where relatedEvent was never set).
//   3. Human-originated row → sender name (or senderFallback fallback
//      when the directory row is missing) on the left, absolute
//      timestamp on the right, body underneath with whitespace
//      preserved.

export interface MessageRowProps {
  origin: "human" | "system";
  body: string;
  senderName: string | null;
  sentAt: Date;
  deletedAt: Date | null;
  relatedEvent: Record<string, unknown> | null;
  // Voice register for the senderFallback strings — the row primitive
  // is shared across staff and family surfaces, but the family-voice
  // strings ("The team" / "Someone on the team") and staff-voice
  // strings ("System" / "Team member") read differently. Today every
  // call site passes "staff"; the prop is here so a future family-side
  // lift can land without a second component.
  register: "family" | "staff";
}

export function MessageRow({
  origin,
  body,
  senderName,
  sentAt,
  deletedAt,
  relatedEvent,
  register,
}: MessageRowProps) {
  if (deletedAt) {
    return (
      <div
        className="text-sm italic"
        style={{ color: "var(--shell-muted)" }}
      >
        Message removed on {formatDate(deletedAt)}.
      </div>
    );
  }

  if (origin === "system") {
    const verbKind =
      typeof relatedEvent?.kind === "string" ? relatedEvent.kind : null;
    return (
      <div>
        <div
          className="text-[10px] font-medium uppercase tracking-[0.16em]"
          style={{ color: "var(--shell-muted)" }}
        >
          {verbKind
            ? verbKindToEyebrow(verbKind)
            : senderFallback(register, "system")}
        </div>
        <div
          className="mt-1 text-sm leading-relaxed"
          style={{ color: "var(--shell-ink)" }}
        >
          {body}
        </div>
        <div
          className="mt-1 font-mono text-[11px] tabular-nums"
          style={{ color: "var(--shell-muted)" }}
        >
          {formatAbsolute(sentAt)}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span
          className="text-sm font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          {senderName ?? senderFallback(register, "human")}
        </span>
        <span
          className="font-mono text-[11px] tabular-nums"
          style={{ color: "var(--shell-muted)" }}
        >
          {formatAbsolute(sentAt)}
        </span>
      </div>
      <p
        className="mt-1 text-sm leading-relaxed whitespace-pre-wrap"
        style={{ color: "var(--shell-ink)" }}
      >
        {body}
      </p>
    </div>
  );
}

// Short "Mon D" date used in the tombstone placeholder. The full
// formatAbsolute helper carries the time-of-day, which reads noisy
// for a deletion event — a row was removed on a day, not at a minute.
function formatDate(at: Date): string {
  return at.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
