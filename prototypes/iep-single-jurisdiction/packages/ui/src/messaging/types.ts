// Messaging primitive types — the surface contracts the @iep/ui/messaging
// chrome speaks. These are presentational shapes only; the data layer
// (`@iep/data/queries/communications`) is free to project rows into them
// however it wants. The primitives never load fixtures themselves.
//
// Lifted from prototypes/iep-messaging/src/lib/feed/types.ts and
// relabelled per docs/messaging-spec.md §4.7 — the prototype's
// privacy_tier (5 values, "policy_public"/"district_internal"/...) is
// replaced by the rights-graph-derived ThreadAudience (6 values, plain
// language labels like "Family + team").

// ---------------------------------------------------------------------------
// Audience — the six labels from §4.7 (was prototype's PrivacyTier).
// ---------------------------------------------------------------------------

/**
 * The six audience labels that appear on every row + reading-pane header.
 *
 * These map 1:1 onto the rights-graph-derived `audience_selector` shapes
 * declared in the messaging spec §1.3; the pill is the user-visible
 * surface for the resolved audience set. They are NOT privacy-tier
 * literals — that distinction belongs to the data layer.
 */
export type ThreadAudience =
  | "family_plus_team" // Family + team — parent_cm_1to1 + family-visible plan-team
  | "plan_team" // Plan team — district_internal, plan-scoped
  | "eval_team" // Eval team — evaluation_team thread
  | "discipline_review" // Discipline review — discipline_review thread
  | "district" // District — district_internal, broad announcement
  | "formal_record"; // Formal record — locked for FERPA

// ---------------------------------------------------------------------------
// Student reference + action verbs — shared across rows.
// ---------------------------------------------------------------------------

export type StudentRef = {
  id: string;
  displayName: string;
  /**
   * ISO 639-1 language code or "en". When non-en + the audience is
   * family-visible, the row stamps a translation-pending chip.
   */
  parentNativeLanguage?: string;
};

export type FeedActionVerb =
  | "Reply"
  | "Resend"
  | "Open thread"
  | "Call log"
  | "Review & sign"
  | "Nudge"
  | "Acknowledge";

// ---------------------------------------------------------------------------
// Messaging row — a row representing a thread with new activity.
// ---------------------------------------------------------------------------

/**
 * Messaging row buckets — threads that need attention by message verb.
 * Distinct from event-row buckets because the source signal is a
 * `messages` row, not a state-machine transition.
 */
export type MessagingBucket =
  | "mentioned"
  | "awaiting_reply"
  | "ard_prep";

export type MessagingFeedRow = {
  kind: "messaging";
  threadId: string;
  bucket: MessagingBucket;
  student: StudentRef;
  subject: string;
  preview: string;
  authorDisplay: string;
  authorRoleShort: string;
  audience: ThreadAudience;
  /** e.g. "2h" or "Mar 12 · 9:04am" — already formatted by the caller. */
  lastActivityAbsolute: string;
  unreadCount: number;
  /** Present on ARD-prep rows; CountdownChip is shown inline. */
  meetingCountdownSchoolDays?: number;
  /** When true, the row stamps a translation-pending hint. */
  translationPending?: boolean;
  /**
   * Short noun-phrase naming the translation language — e.g. "Spanish".
   * When absent and `translationPending` is true, the chip renders a
   * generic "Translation pending" label.
   */
  translationLanguageLabel?: string;
  verb: FeedActionVerb;
  /**
   * Plain-language reason this row appears in the persona's inbox —
   * rendered by ThreadJustification.
   */
  justification: string;
};

// ---------------------------------------------------------------------------
// Event row — a row representing a state-machine event that needs attention.
// ---------------------------------------------------------------------------

export type EventBucket =
  | "signatures_requested"
  | "awaiting_acknowledgement"
  | "implementer_briefings_pending";

export type EventFeedRow = {
  kind: "event";
  eventId: string;
  bucket: EventBucket;
  student: StudentRef;
  /** e.g. "PWN — placement change" */
  verbLabel: string;
  /** Short uppercase tag — e.g. "PWN", "SIGN", "BRIEF". */
  tag: string;
  /** One-line context body. */
  detail: string;
  audience: ThreadAudience;
  /** Already formatted by the caller — e.g. "Mar 18". */
  deadlineAbsolute?: string;
  /** Optional clause explaining the deadline — e.g. "5 school days before ARD". */
  deadlineRubric?: string;
  daysOutstanding?: number;
  translationPending?: boolean;
  translationLanguageLabel?: string;
  verb: FeedActionVerb;
  justification: string;
};

export type FeedRowItem = MessagingFeedRow | EventFeedRow;

// ---------------------------------------------------------------------------
// Side-rail surfaces.
// ---------------------------------------------------------------------------

export type UpcomingItem = {
  id: string;
  /** Already formatted — e.g. "Mon". */
  weekday: string;
  /** Already formatted — e.g. "3/16". */
  dateLabel: string;
  title: string;
  student: StudentRef;
  schoolDaysOut: number;
};

export type ActivityEntry = {
  id: string;
  /** Single-line plain-language verb summary. */
  verbLine: string;
  /** Already formatted — e.g. "14 min ago". */
  ago: string;
};

export type PinnedThread = {
  id: string;
  subject: string;
  student: StudentRef;
  messageCount: number;
  participantCount: number;
  audience: ThreadAudience;
};
