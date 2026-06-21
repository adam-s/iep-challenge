// System-message renderers — pure, deterministic, no I/O.
//
// Every meaningful state-machine transition emits exactly one
// `origin = "system"` message into one or more threads. The body is
// canonical and never edited at rest; the UI styles it differently from
// user messages (neutral bubble, eyebrow naming the event verb, link-out
// chip to the artifact). See temp/messaging-spec.md §3 for the
// trigger → thread → body mapping table.
//
// The renderer branches on audience. The same payload renders two
// distinct bodies — a family-voice line (plain language, no acronyms,
// addressed to "you") and a staff-voice line (concise, sanctioned
// acronyms ride free). The thread's audience determines which voice
// the call-site asks for: parent_cm_1to1 reading panes render family,
// staff inboxes (case-manager, teacher, specialist, admin) render staff.
//
// The stored `messages.body` at write time uses the audience of the
// thread the auto-post lands in; the render-time call can re-derive
// either voice from `relatedEvent.payload` so a parent and a case
// manager looking at the same plan_team thread row each see their own
// voice (Phase 3+ when plan_team lights up).

import { SCOPE_PHRASE, TRIGGER_HEADLINE, type PwnScope, type PwnTrigger } from "../pwn";

// ---------------------------------------------------------------------------
// SystemMessageKind — every foreseen auto-post trigger.
// ---------------------------------------------------------------------------

export const SYSTEM_MESSAGE_KINDS = [
  // PWN lifecycle
  "pwn_delivered",
  "pwn_acknowledged",
  "pwn_aged_out",

  // Consent lifecycle
  "consent_requested",
  "consent_received",
  "consent_refused",
  "consent_revoked",

  // Evaluation lifecycle
  "evaluation_opened",
  "evaluation_reed_complete",
  "report_finalized",
  "eligibility_determined",

  // ARD / meeting lifecycle
  "meeting_scheduled",
  "meeting_notice_sent",
  "meeting_convened",
  "meeting_consensus",
  "meeting_finalized",
  "ard_recess_started",
  "ard_reconvened",
  "ard_forced",
  "amendment_signed",
  "amendment_revoked",

  // Discipline lifecycle
  "discipline_incident",
  "mdr_scheduled",
  "manifestation_signed",

  // Transfer / §504 lifecycle
  "transfer_notice_sent",
  "section504_finalized",
  "section504_safeguards_delivered",
] as const;

export type SystemMessageKind = (typeof SYSTEM_MESSAGE_KINDS)[number];

// ---------------------------------------------------------------------------
// SystemMessagePayload — discriminated union of the per-kind payload.
// ---------------------------------------------------------------------------

export type SystemMessagePayload =
  | {
      kind: "pwn_delivered";
      pwnId: string;
      trigger: PwnTrigger;
      scope: PwnScope;
      deliveredAt: string; // ISO timestamp
    }
  | { kind: "pwn_acknowledged"; pwnId: string; acknowledgedAt: string; personDisplayName: string }
  | { kind: "pwn_aged_out"; pwnId: string; daysOutstanding: number }
  | { kind: "consent_requested"; consentRecordId: string; consentTypeLabel: string }
  | { kind: "consent_received"; consentRecordId: string; consentTypeLabel: string }
  | { kind: "consent_refused"; consentRecordId: string; consentTypeLabel: string }
  | { kind: "consent_revoked"; consentRecordId: string; consentTypeLabel: string }
  | { kind: "evaluation_opened"; evaluationId: string; evaluationKind: string }
  | { kind: "evaluation_reed_complete"; evaluationId: string; areaCount: number }
  | { kind: "report_finalized"; evaluationId: string }
  | { kind: "eligibility_determined"; evaluationId: string; outcome: string }
  | { kind: "meeting_scheduled"; meetingId: string; meetingKind: string; date: string }
  | { kind: "meeting_notice_sent"; meetingId: string; meetingKind: string; date: string }
  | { kind: "meeting_convened"; meetingId: string }
  | { kind: "meeting_consensus"; meetingId: string }
  | { kind: "meeting_finalized"; meetingId: string }
  | { kind: "ard_recess_started"; meetingId: string; dissentStatement?: string }
  | { kind: "ard_reconvened"; meetingId: string; date: string }
  | { kind: "ard_forced"; meetingId: string }
  | { kind: "amendment_signed"; amendmentId: string; reason?: string }
  | { kind: "amendment_revoked"; amendmentId: string; reason?: string }
  | { kind: "discipline_incident"; incidentId: string; date: string; cumulativeRemovalDays: number }
  | { kind: "mdr_scheduled"; incidentId: string; date: string }
  | { kind: "manifestation_signed"; incidentId: string; outcome: string; fbaPlanned?: boolean }
  | { kind: "transfer_notice_sent"; transferId: string; recipientName: string }
  | { kind: "section504_finalized"; planId: string; effectiveDate: string }
  | { kind: "section504_safeguards_delivered"; planId: string; milestone: string };

// ---------------------------------------------------------------------------
// SystemMessageAudience — render-time voice selector.
//
// The body is the literal text the reader sees in the thread. Family
// readers (guardians, surrogates) get plain-language sentences with no
// acronyms, addressed to "you". Staff readers (case manager, teacher,
// specialist, administrator) get concise sentences with sanctioned
// acronyms (PWN, ARD, IEP, REED, FBA, BIP) riding free.
//
// Auditors render with the staff voice — they want the same compact
// timeline a CM sees, not the family rewording.
// ---------------------------------------------------------------------------

export type SystemMessageAudience = "family" | "staff";

export interface RenderSystemMessageOptions {
  audience: SystemMessageAudience;
}

// Acronyms the staff voice may use without expansion. Mirrors
// messaging-spec §4.2 "Voice register" and the citation-audit Tier-3
// guard: these acronyms NEVER appear in family-voice bodies.
const STAFF_ACRONYM_REGEX = /\b(PWN|ARD|FAPE|IDEA|LEA|FBA|BIP|REED|MDR|IEP|IAES)\b/;

// ---------------------------------------------------------------------------
// renderSystemMessageBody — one-line plain-language body, branched by audience.
//
// No §-cites here regardless of audience (Tier-2 leakage rule from
// CLAUDE.md). The link-out to the formal artifact is rendered by the UI
// from `related_event`. Family voice expands every acronym; staff voice
// keeps them tight.
//
// Unshipped kinds throw "not yet implemented" so a misrouted call
// fails loudly instead of writing a stub string into a real thread.
// When Agent B (or any later cycle) lights up a new auto-post, the
// throw is replaced with the canonical templates from
// temp/messaging-spec.md §3.1 in both voices.
// ---------------------------------------------------------------------------

export function renderSystemMessageBody(
  payload: SystemMessagePayload,
  options: RenderSystemMessageOptions,
): string {
  const family = options.audience === "family";

  switch (payload.kind) {
    case "pwn_delivered": {
      if (family) {
        // The verb-label combination keeps the family-facing copy plain
        // (e.g. "Propose a change to placement") while preserving the
        // four-by-four matrix from PwnTrigger × PwnScope. We use the
        // headline form, not the formal legal label.
        const verb = TRIGGER_HEADLINE[payload.trigger];
        const scope = SCOPE_PHRASE[payload.scope];
        return `A letter about the plan was sent to you: ${verb} to ${scope}. Please open it and let the team know you have seen it.`;
      }
      const verb = TRIGGER_HEADLINE[payload.trigger];
      const scope = SCOPE_PHRASE[payload.scope];
      return `PWN delivered to the family: ${verb} to ${scope}. Awaiting acknowledgement.`;
    }

    case "pwn_acknowledged": {
      if (family) {
        return `You acknowledged the letter on ${formatDate(payload.acknowledgedAt)}.`;
      }
      return `Acknowledged by ${payload.personDisplayName} on ${formatDate(payload.acknowledgedAt)}.`;
    }

    case "pwn_aged_out": {
      if (family) {
        return `The letter the team sent has not been acknowledged yet. A team member will follow up with you soon.`;
      }
      return `PWN aged out after ${payload.daysOutstanding} day${payload.daysOutstanding === 1 ? "" : "s"} without an acknowledgement. Follow-up required.`;
    }

    case "consent_requested": {
      if (family) {
        return `The team is asking for your permission: ${payload.consentTypeLabel}. Open the permission panel to reply.`;
      }
      return `Permission requested from the family: ${payload.consentTypeLabel}.`;
    }

    case "consent_received": {
      if (family) {
        return `You approved ${payload.consentTypeLabel}. Thank you.`;
      }
      return `Family granted permission: ${payload.consentTypeLabel}.`;
    }

    case "consent_refused": {
      if (family) {
        return `You declined ${payload.consentTypeLabel}. The team will reach out to talk about next steps.`;
      }
      return `Family refused permission: ${payload.consentTypeLabel}.`;
    }

    case "consent_revoked": {
      if (family) {
        return `You took back your permission for ${payload.consentTypeLabel}.`;
      }
      return `Family revoked permission: ${payload.consentTypeLabel}.`;
    }

    case "meeting_scheduled": {
      const when = formatDate(payload.date);
      if (family) {
        return `A meeting was scheduled for your child on ${when}. The team will send a written notice with the details.`;
      }
      return `Meeting scheduled: ${payload.meetingKind} on ${when}.`;
    }

    case "meeting_consensus": {
      if (family) {
        return `The team reached agreement on the plan.`;
      }
      return `ARD consensus recorded for meeting ${payload.meetingId}.`;
    }

    case "manifestation_signed": {
      // The outcome arrives as a discipline-machine enum literal
      // ("yes_manifestation" | "no_manifestation" | …) — translate to
      // plain language for the family voice; the staff voice keeps it
      // tight but still rephrased so the body reads naturally.
      const rawOutcome = payload.outcome;
      const familyOutcome =
        rawOutcome === "yes_manifestation"
          ? "the behavior was related to your child's disability"
          : rawOutcome === "no_manifestation"
            ? "the behavior was not related to your child's disability"
            : rawOutcome;
      const staffOutcome =
        rawOutcome === "yes_manifestation"
          ? "manifestation"
          : rawOutcome === "no_manifestation"
            ? "no manifestation"
            : rawOutcome;
      if (family) {
        const followup = payload.fbaPlanned
          ? " The team also planned a behavior assessment to help understand what is going on."
          : "";
        return `The team finished a review of the recent incident. They decided that ${familyOutcome}.${followup}`;
      }
      const fbaTail = payload.fbaPlanned ? " FBA scheduled." : "";
      return `Manifestation determination signed: ${staffOutcome}.${fbaTail}`;
    }

    // Kinds shipped in earlier cycles but not yet wired through an
    // auto-post path that this renderer is invoked from. Keep the throw
    // until the matching service mutation lands so a stub string never
    // leaks into a real thread.
    case "meeting_notice_sent":
    case "meeting_convened":
    case "meeting_finalized":
    case "ard_recess_started":
    case "ard_reconvened":
    case "ard_forced":
    case "amendment_signed":
    case "amendment_revoked":
    case "evaluation_opened":
    case "evaluation_reed_complete":
    case "report_finalized":
    case "eligibility_determined":
    case "discipline_incident":
    case "mdr_scheduled":
    case "transfer_notice_sent":
    case "section504_finalized":
    case "section504_safeguards_delivered":
      throw new Error(
        `renderSystemMessageBody: kind "${payload.kind}" is not yet implemented.`,
      );
  }
}

// Pure date formatter — kept here so the renderer stays self-contained
// (no I/O, no external Intl config). Inputs are ISO strings from the
// payload; the renderer never reads `Date.now()`.
function formatDate(iso: string): string {
  // Defensive parse: ISO 8601 inputs only. If parsing fails fall back
  // to the raw string so the body still renders something legible.
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// Test helper — re-exported so the suite can use the same regex the
// staff/family branches are written against. Family-voice bodies must
// never trigger this regex; staff-voice bodies have no constraint.
export const STAFF_ACRONYM_PATTERN = STAFF_ACRONYM_REGEX;
