// Domain split: every feed row is either a messaging row or an event row.
// See plan: ~/.claude/plans/precious-forging-ladybug.md § "Two domains".

export type PrivacyTier =
  | "policy_public"
  | "district_internal"
  | "student_restricted"
  | "family_visible"
  | "formal_record";

export type PersonaKind =
  | "case_manager"
  | "teacher"
  | "specialist"
  | "administrator"
  | "evaluator"
  | "guardian";

export type Persona = {
  id: string;
  displayName: string;
  kind: PersonaKind;
  shortLabel: string;
};

export type StudentRef = {
  id: string;
  displayName: string;
  parentNativeLanguage: string;
};

export type ActionVerb =
  | "Reply"
  | "Resend"
  | "Open thread"
  | "Call log"
  | "Review & sign"
  | "Nudge"
  | "Acknowledge";

// ---------------------------------------------------------------------------
// Messaging domain
// ---------------------------------------------------------------------------

export type MessagingBucket =
  | "mentioned"
  | "awaiting_reply"
  | "ard_prep";

export type MessagingRow = {
  kind: "messaging";
  threadId: string;
  bucket: MessagingBucket;
  student: StudentRef;
  subject: string;
  preview: string;
  authorDisplay: string;
  authorRoleShort: string; // e.g., "OT", "gen-ed"
  audience: PrivacyTier;
  lastActivityAbsolute: string; // e.g., "2h" or "Mar 12 · 9:04am"
  unreadCount: number;
  meetingCountdownSchoolDays?: number; // ARD prep rows
  translationPending?: boolean;
  verb: ActionVerb;
  justification: string;
};

// ---------------------------------------------------------------------------
// Event-stream domain
// ---------------------------------------------------------------------------

export type EventBucket =
  | "signatures_requested"
  | "awaiting_acknowledgement"
  | "implementer_briefings_pending";

export type EventRow = {
  kind: "event";
  eventId: string;
  bucket: EventBucket;
  student: StudentRef;
  verbLabel: string; // e.g., "PWN — placement change"
  tag: string; // e.g., "SIGN" "PWN" "BRIEF"
  detail: string; // one-line context
  audience: PrivacyTier;
  deadlineAbsolute?: string; // e.g., "Mar 18"
  deadlineRubric?: string; // e.g., "5 school days before ARD"
  daysOutstanding?: number;
  translationPending?: boolean;
  verb: ActionVerb;
  justification: string;
};

export type FeedRow = MessagingRow | EventRow;

// ---------------------------------------------------------------------------
// Other sections
// ---------------------------------------------------------------------------

export type UpcomingItem = {
  id: string;
  weekday: string; // "Mon"
  dateLabel: string; // "3/16"
  title: string;
  student: StudentRef;
  schoolDaysOut: number;
};

export type ActivityEntry = {
  id: string;
  verbLine: string; // "Yvette acknowledged Riley's placement-change PWN"
  ago: string; // "14 min ago"
};

export type PinnedThread = {
  id: string;
  subject: string;
  student: StudentRef;
  messageCount: number;
  participantCount: number;
  audience: PrivacyTier;
};

export type HomeFeed = {
  persona: Persona;
  counts: {
    actionNeeded: number;
    subscribed: number;
    mentions: number;
  };
  upcomingThisWeek: UpcomingItem[];
  actionNeeded: FeedRow[];
  recentActivity: ActivityEntry[];
  pinned: PinnedThread[];
};
