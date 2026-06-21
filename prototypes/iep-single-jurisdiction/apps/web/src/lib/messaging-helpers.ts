import type { MessagingThreadKind } from "@iep/data";
import {
  type SystemMessageKind,
  type SystemMessagePayload,
  type ThreadKind,
  renderSystemMessageBody,
} from "@iep/domain/messaging";
import type { ThreadAudience } from "@iep/ui";

// Shared inbox helpers for /parent/messages and /case-manager/messages,
// plus the reusable time formatters those inboxes grew (which the
// dashboard activity rails and consent/notice/PWN summaries on
// /case-manager, /case-manager/students/[id], /parent, and
// /admin/families/[id] had each cloned).
//
// Both messaging surfaces independently grew copies of the same five
// helpers (trimPreview, formatRelative, formatAbsolute,
// renderSystemBody* fallback, previewForLastMessage). They drifted: the
// parent side truncated at 120 chars while CM truncated at 140; the
// family-voice and staff-voice body renderers were byte-identical except
// for the audience argument. Lifting them here keeps the two inboxes in
// lockstep so a fix on one side reaches both, and removes the
// audience-branching duplication entirely.
//
// The non-messaging surfaces had each cloned formatRelative with their
// own drift on the day-threshold (< 7 vs. < 30), whether to emit
// "yesterday", how to label a null timestamp, and whether to use
// minute/hour granularity or stay at day-level for family voice. Rather
// than fork by surface, formatRelative now takes an options bag so each
// caller declares its preferred behavior at the call site. The defaults
// match the messaging inboxes' historical behavior so the existing
// imports here are unaffected.
//
// All helpers are persona-agnostic: audience is an argument, not a
// hardcoded constant. The caller decides whether a thread reads in
// family or staff voice. The time helpers in this module are reusable
// outside messaging — if they grow further consumers we can split this
// module into time-helpers.ts + messaging-helpers.ts; for now one file
// keeps the surface small.

// ── Defaults ───────────────────────────────────────────────────────────

// Default truncation length for inbox previews. 120 chars is the parent
// side's historical setting (the CM inbox used 140; the audit picked 120
// as the floor so a one-line preview reads at single-row height on both
// inboxes' typography). A caller that wants more room can pass an
// explicit maxLen.
const DEFAULT_PREVIEW_MAX_LEN = 120;

// ── Thread-kind union ──────────────────────────────────────────────────

// The schema enum (`MessagingThreadKind`) and the domain `ThreadKind`
// overlap but don't agree — the schema carries selector-alias variants
// (`evaluation_thread`, `meeting_thread`, `specialist_cm_per_eval`)
// while the domain carries the resolved canonical kinds
// (`evaluation_team`, `meeting_prep`, `specialist_cm`) plus structural
// kinds the schema enum hasn't lit up yet (`school_announcement`,
// `staff_thread`, `formal_record_thread`). The helpers accept the union
// so a row's `threadKind` (schema-side) and a domain-side
// `threadKindForSelector` result can both flow in without a translation
// layer at the call site; the switches below enumerate every value in
// the union and a `never` default fires if either side widens.
export type AnyThreadKind = ThreadKind | MessagingThreadKind;

// ── Text helpers ───────────────────────────────────────────────────────

/**
 * Collapse whitespace and truncate `text` to `maxLen` characters, ending
 * with an ellipsis when truncated. Returns the empty string for a
 * falsy/empty input rather than throwing — the inbox preview is the
 * caller's last line of defense, so a missing body must not crash the
 * row.
 */
export function trimPreview(
  text: string,
  maxLen: number = DEFAULT_PREVIEW_MAX_LEN,
): string {
  if (!text) return "";
  const oneLine = text.replace(/\s+/g, " ").trim();
  if (oneLine.length <= maxLen) return oneLine;
  return `${oneLine.slice(0, maxLen - 1)}…`;
}

// ── Time formatting ────────────────────────────────────────────────────

/**
 * Options controlling how `formatRelative` renders its output. The
 * defaults match the messaging-inbox behavior (its original use case);
 * non-messaging callers override these to match their surface's tone
 * and density.
 */
export type FormatRelativeOptions = {
  /**
   * The "now" instant against which `at` is compared. Parameterized so
   * tests and snapshot captures can pin the clock. Defaults to
   * `new Date()`.
   */
  now?: Date;
  /**
   * Label rendered when `at` is null. Messaging inboxes use the em-dash
   * sentinel `"—"`; the parent dashboard prefers the softer
   * `"recently"`; staff surfaces that pass a non-nullable Date can
   * leave this at the default since it's unreachable. Defaults to `"—"`.
   */
  nullLabel?: string;
  /**
   * Granularity of the relative label.
   *
   * - `"minute"` (default): produces "just now" / "Nm ago" / "Nh ago" /
   *   "Nd ago" / fallback. Used by messaging inboxes and staff activity
   *   rails where a fresh row reads as minutes/hours, not "today".
   * - `"day"`: collapses sub-day deltas to "today" and renders days as
   *   "N days ago" (with a space). Used by the parent dashboard's
   *   consent/notice/PWN summaries where a family-voice sentence
   *   ("Asked today — …") reads better than "Asked 2h ago — …".
   *
   * Defaults to `"minute"`.
   */
  granularity?: "minute" | "day";
  /**
   * When `granularity === "minute"`, whether a 1-day delta renders as
   * the literal "yesterday" (true) or as "1d ago" (false). The
   * messaging inboxes use "yesterday"; the staff activity rails went
   * straight to "1d ago" for visual consistency with "2d ago",
   * "3d ago", … Defaults to `true`.
   *
   * Ignored when `granularity === "day"` — that mode always emits
   * "yesterday" for the 1-day case since the family-voice surfaces
   * read it as natural prose.
   */
  includeYesterday?: boolean;
  /**
   * Day threshold past which the helper falls back to an absolute
   * "Mon D" date instead of "Nd ago" / "N days ago". The messaging
   * inboxes use 7 (a week-old row in an inbox is easier to scan as a
   * date); staff activity rails and the parent dashboard use 30 (a
   * month of relative deltas keeps the rail's density up). Defaults to
   * `7`.
   */
  dayThreshold?: number;
};

/**
 * Relative time label for an inbox row's last-activity timestamp or any
 * other "how long ago did this happen" display.
 *
 * Behavior depends on `granularity`:
 * - `"minute"` (default): "just now", "Nm ago", "Nh ago", optionally
 *   "yesterday", "Nd ago", then a "Mon D" fallback past `dayThreshold`.
 * - `"day"`: "today", "yesterday", "N days ago", then a "Mon D"
 *   fallback past `dayThreshold`.
 *
 * Defaults match the messaging inboxes' historical behavior; staff and
 * family surfaces with different tone needs pass an options bag. See
 * `FormatRelativeOptions` for the per-axis rationale.
 */
export function formatRelative(
  at: Date | null,
  options: FormatRelativeOptions = {},
): string {
  const {
    now = new Date(),
    nullLabel = "—",
    granularity = "minute",
    includeYesterday = true,
    dayThreshold = 7,
  } = options;
  if (!at) return nullLabel;
  const ago = now.getTime() - at.getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  if (granularity === "day") {
    const days = Math.floor(ago / dayMs);
    if (days < 1) return "today";
    if (days === 1) return "yesterday";
    if (days < dayThreshold) return `${days} days ago`;
    return at.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  const minutes = Math.floor(ago / (60 * 1000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1 && includeYesterday) return "yesterday";
  if (days < dayThreshold) return `${days}d ago`;
  return at.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * Fixed-format absolute timestamp for a thread-detail message row.
 * "Mon D, h:mm AM" — the staff surface uses this on every system and
 * human row so the transcript reads at a glance regardless of how old
 * the message is.
 */
export function formatAbsolute(at: Date): string {
  return at.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// ── System-message body rendering ──────────────────────────────────────

/**
 * Re-render a system-message body in the requested audience voice from
 * the structured `relatedEvent` JSON. Falls back to `fallback` (the
 * stored body) on malformed payload or an unshipped kind.
 *
 * Both inboxes need this: the parent surface re-renders in family voice
 * so a guardian never sees staff acronyms (PWN / ARD / FBA / …) even
 * when the persisted body was written in staff voice; the CM surface
 * re-renders in staff voice so the inbox preview stays concise even
 * when the persisted body was written for the family thread.
 *
 * The previous parent-side and CM-side copies were byte-identical
 * except for the audience argument. This is the single source of truth.
 */
export function renderSystemBodyForAudience(
  relatedEvent: unknown,
  fallback: string,
  audience: "family" | "staff",
): string {
  if (!relatedEvent || typeof relatedEvent !== "object") return fallback;
  const payload = (relatedEvent as { payload?: unknown }).payload;
  if (!payload || typeof payload !== "object" || !("kind" in payload)) {
    return fallback;
  }
  try {
    return renderSystemMessageBody(payload as SystemMessagePayload, {
      audience,
    });
  } catch {
    // Unshipped kinds throw — fall back to whatever the auto-post wrote
    // so the row still renders something legible. A red-team check can
    // re-grep for staff acronyms in the stored body to detect
    // un-rendered kinds before they reach a real family.
    return fallback;
  }
}

// ── Thread-kind → audience-pill mapping ────────────────────────────────

/**
 * Map a thread's canonical kind onto the AudiencePill audience the
 * shared @iep/ui primitive renders. Both inbox surfaces and the parent
 * thread-detail header use this — pulling the mapping to one place
 * keeps every pill in lockstep when a new thread kind lights up.
 *
 * The spec (§2 of messaging-spec.md) names the kinds in schema voice
 * (`evaluation_thread`, `meeting_thread`, `specialist_cm_per_eval`) but
 * the AudiencePill labels them in family voice; this helper bridges
 * the two vocabularies. `formal_record_thread` maps to the dedicated
 * `formal_record` pill — the FERPA-locked transcript reads as a
 * distinct audience from the plan team. The default fallback is
 * `plan_team` — a safer floor than `family_plus_team`, which would
 * leak a family-visible pill onto a district-internal thread.
 */
export function audienceForThreadKind(kind: AnyThreadKind): ThreadAudience {
  switch (kind) {
    case "parent_cm_1to1":
      return "family_plus_team";
    case "plan_team":
    case "meeting_thread":
    case "meeting_prep":
      return "plan_team";
    case "evaluation_thread":
    case "evaluation_team":
    case "specialist_cm_per_eval":
    case "specialist_cm":
      return "eval_team";
    case "discipline_review":
      return "discipline_review";
    case "district_announcement":
    case "school_announcement":
      return "district";
    case "formal_record_thread":
      return "formal_record";
    case "staff_thread":
      return "plan_team";
    default: {
      // Exhaustiveness check — if either ThreadKind or
      // MessagingThreadKind widens without a case above, `_exhaustive`
      // is no longer narrowed to `never` and the build fails. The
      // runtime fallback returns the safer floor ("plan_team") so an
      // unknown kind never accidentally upgrades to a wider audience.
      const _exhaustive: never = kind;
      void _exhaustive;
      return "plan_team";
    }
  }
}

// ── Thread-kind plain-language label ───────────────────────────────────

/**
 * Voice register for `threadKindLabel`. `family` reads natural to a
 * guardian ("Your case manager"); `staff` reads as the short tag a CM
 * scans in their inbox ("1:1"). Pull the register from the call site —
 * the same threadKind reads differently in the parent inbox and the CM
 * inbox.
 */
export type ThreadKindRegister = "family" | "staff";

/**
 * Plain-language label for a thread's canonical kind, voiced for either
 * the family or staff register. Promoted from inline switches on each
 * inbox surface (the parent inbox, the CM inbox, and both thread-detail
 * pages each carried near-twin switches that drifted on tone). One
 * source of truth keeps the label set in lockstep when a new
 * threadKind lights up.
 *
 * - `family` voice — addresses the guardian directly ("Your case
 *   manager", "Your child's plan team"); avoids acronyms; reads as a
 *   sentence fragment rather than a chip tag.
 * - `staff` voice — the short chip tags used on the CM inbox row
 *   ("1:1", "Plan team", "Eval team") and the thread-detail eyebrow on
 *   staff surfaces.
 */
export function threadKindLabel(
  kind: AnyThreadKind,
  register: ThreadKindRegister,
): string {
  if (register === "family") {
    switch (kind) {
      case "parent_cm_1to1":
        return "Your case manager";
      case "plan_team":
      case "meeting_thread":
      case "meeting_prep":
        return "Your child's plan team";
      case "evaluation_thread":
      case "evaluation_team":
      case "specialist_cm_per_eval":
      case "specialist_cm":
        return "Evaluation team";
      case "discipline_review":
        return "Discipline review";
      case "district_announcement":
      case "school_announcement":
        return "From the district";
      case "formal_record_thread":
        return "Formal record";
      case "staff_thread":
        return "Your child's plan team";
      default: {
        const _exhaustive: never = kind;
        void _exhaustive;
        return "Your child's plan team";
      }
    }
  }
  switch (kind) {
    case "parent_cm_1to1":
      return "1:1";
    case "plan_team":
      return "Plan team";
    case "meeting_thread":
    case "meeting_prep":
      return "Meeting prep";
    case "evaluation_thread":
    case "evaluation_team":
    case "specialist_cm_per_eval":
    case "specialist_cm":
      return "Eval team";
    case "discipline_review":
      return "Discipline review";
    case "district_announcement":
    case "school_announcement":
      return "District";
    case "formal_record_thread":
      return "Formal record";
    case "staff_thread":
      return "Plan team";
    default: {
      const _exhaustive: never = kind;
      void _exhaustive;
      return "Thread";
    }
  }
}

// ── Sender-display fallback ────────────────────────────────────────────

/**
 * Voice register for `senderFallback`. Mirrors the `threadKindLabel`
 * register so a single argument carries through the row.
 */
export type SenderFallbackRegister = "family" | "staff";

/**
 * Fallback display name for a message row whose sender can't be named
 * directly (deactivated person, system origin, missing directory row).
 * Replaces three inconsistent inline strings that had drifted across the
 * messaging surfaces:
 *
 * - parent thread → "Someone on the team" (deactivated human sender)
 * - CM thread → "Team member" (deactivated human sender)
 * - either thread → "The team" (system origin, family voice)
 * - CM thread → "System" (system origin, staff voice)
 *
 * Pulling the four strings to one helper keeps the voices coherent
 * across persona surfaces. The four return values are stable strings —
 * a copy edit lands here and the rows update together.
 */
export function senderFallback(
  register: SenderFallbackRegister,
  origin: "system" | "human",
): string {
  if (register === "family") {
    return origin === "system" ? "The team" : "Someone on the team";
  }
  return origin === "system" ? "System" : "Team member";
}

// ── Last-message preview projection ────────────────────────────────────

/**
 * Compose an inbox-row preview from the most-recent message on a
 * thread. System messages re-render from their structured payload in
 * the requested audience voice; human messages use the stored body.
 * An empty thread returns a calm "No messages yet." fallback so the row
 * never collapses to an empty string.
 *
 * The truncation length defaults to DEFAULT_PREVIEW_MAX_LEN; a caller
 * that wants more room (the CM inbox used 140 historically) can pass
 * `maxLen` to widen the cap.
 */
export function previewForLastMessage(
  lastMessage: {
    body: string;
    origin: "human" | "system";
    relatedEvent: unknown;
  } | null,
  audience: "family" | "staff",
  maxLen: number = DEFAULT_PREVIEW_MAX_LEN,
): string {
  if (!lastMessage) return "No messages yet.";
  const source =
    lastMessage.origin === "system"
      ? renderSystemBodyForAudience(
          lastMessage.relatedEvent,
          lastMessage.body,
          audience,
        )
      : lastMessage.body;
  return trimPreview(source, maxLen);
}

// ── Staff-voice system-message eyebrow ─────────────────────────────────

/**
 * Staff-voice eyebrow for a system message's event verb. The argument is
 * widened to `SystemMessageKind | string` so a caller pulling
 * `relatedEvent.kind` (typed as `unknown` after the upstream JSON
 * decode) can hand the raw string in without a cast — the switch
 * narrows to `SystemMessageKind` internally via a single cast at the
 * top, and the exhaustiveness check at the default fails the build if
 * a new SystemMessageKind lands without a label here.
 *
 * Lifted verbatim from the cycle-65 exhaustive switch that was cloned
 * across /case-manager, /teacher, /specialist, /admin, and /audit
 * thread-detail pages. Promoting the function to one module keeps the
 * staff-voice eyebrow set in lockstep when a new system-message kind
 * lights up — a forgotten label on one surface used to drift silently
 * across cycles.
 *
 * The family-voice eyebrow set (cycle 52's `systemMessageEyebrow` on
 * /parent/messages/[threadId]) is intentionally NOT consolidated here:
 * the family register reads as natural prose ("A letter about the
 * plan was sent") rather than a chip tag, so the two voice registers
 * are different functions with the same input domain.
 */
export function verbKindToEyebrow(kind: SystemMessageKind | string): string {
  const k = kind as SystemMessageKind;
  switch (k) {
    case "pwn_delivered":
      return "PWN delivered";
    case "pwn_acknowledged":
      return "PWN acknowledged";
    case "pwn_aged_out":
      return "PWN aged out";
    case "consent_requested":
      return "Consent requested";
    case "consent_received":
      return "Consent received";
    case "consent_refused":
      return "Consent refused";
    case "consent_revoked":
      return "Consent revoked";
    case "evaluation_opened":
      return "Evaluation opened";
    case "evaluation_reed_complete":
      return "REED complete";
    case "report_finalized":
      return "Report finalized";
    case "eligibility_determined":
      return "Eligibility determined";
    case "meeting_scheduled":
      return "Meeting scheduled";
    case "meeting_notice_sent":
      return "Meeting notice sent";
    case "meeting_convened":
      return "Meeting convened";
    case "meeting_consensus":
      return "ARD consensus";
    case "meeting_finalized":
      return "Meeting finalized";
    case "ard_recess_started":
      return "ARD recess";
    case "ard_reconvened":
      return "ARD reconvened";
    case "ard_forced":
      return "ARD forced";
    case "amendment_signed":
      return "Amendment signed";
    case "amendment_revoked":
      return "Amendment revoked";
    case "discipline_incident":
      return "Discipline incident";
    case "mdr_scheduled":
      return "MDR scheduled";
    case "manifestation_signed":
      return "MDR signed";
    case "transfer_notice_sent":
      return "Transfer notice sent";
    case "section504_finalized":
      return "§504 plan finalized";
    case "section504_safeguards_delivered":
      return "§504 safeguards delivered";
    default: {
      // Exhaustiveness check — if SYSTEM_MESSAGE_KINDS widens without a
      // case above, `_exhaustive` is no longer narrowed to `never` and
      // the build fails. The runtime fallback returns the raw kind so
      // an unlabeled verb still surfaces in the row rather than
      // crashing the render.
      const _exhaustive: never = k;
      void _exhaustive;
      return String(kind);
    }
  }
}

// ── Staff-voice audience descriptor ────────────────────────────────────

/**
 * Staff-voice descriptor for a thread's audience. Used in the
 * thread-detail H1 ("{student} · {descriptor}") on every staff surface
 * (/case-manager, /teacher, /specialist, /admin, /audit). Lifted from
 * the byte-identical clones that grew across cycles 65–74.
 *
 * Uses ASCII `↔` (U+2194) — the audit-side clone shipped with
 * `<->` ASCII which broke the descriptor's visual rhyme with the
 * other four pages. One source of truth keeps the typography in
 * lockstep.
 *
 * The fallback returns "Conversation" — a calm floor that reads
 * truthfully if a future ThreadKind/MessagingThreadKind variant lands
 * without a case here. The exhaustiveness check fails the build first;
 * the fallback is the runtime safety net.
 */
export function audienceDescriptorForKind(kind: AnyThreadKind): string {
  switch (kind) {
    case "parent_cm_1to1":
      return "Family ↔ CM";
    case "plan_team":
      return "Plan team";
    case "evaluation_thread":
    case "evaluation_team":
      return "Evaluation team";
    case "specialist_cm_per_eval":
    case "specialist_cm":
      return "Specialist ↔ CM";
    case "discipline_review":
      return "Discipline review";
    case "district_announcement":
    case "school_announcement":
      return "District announcement";
    case "meeting_thread":
    case "meeting_prep":
      return "Meeting prep";
    case "staff_thread":
      return "Staff thread";
    case "formal_record_thread":
      return "Formal record";
    default: {
      const _exhaustive: never = kind;
      void _exhaustive;
      return "Conversation";
    }
  }
}

// ── Staff-voice thread-detail title ────────────────────────────────────

/**
 * Compose the page-header title on a staff-voice thread-detail surface.
 * The default shape is `{student} · {descriptor}`, which reads well
 * when the thread is scoped to one student.
 *
 * `district_announcement` and `school_announcement` threads have no
 * per-student scope (the upstream studentName falls back to "District"),
 * so the prefix is dropped and the descriptor stands alone — otherwise
 * the header reads as the awkward "District · District announcement".
 *
 * Lifted from the cycle 65/71-74 clones; one source of truth keeps
 * the title format in lockstep when a new district-scope thread kind
 * lights up.
 */
export function titleForThread(
  kind: AnyThreadKind,
  studentName: string,
  audienceDescriptor: string,
): string {
  if (kind === "district_announcement" || kind === "school_announcement") {
    return audienceDescriptor;
  }
  return `${studentName} · ${audienceDescriptor}`;
}
