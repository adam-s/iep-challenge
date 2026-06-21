import {
  Activity,
  AlertCircle,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  FileCheck,
  FileEdit,
  FileSignature,
  FileText,
  GitBranch,
  Mail,
  MessageSquare,
  PenLine,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";

// Shared helpers for the six persona Feed surfaces — /parent/feed,
// /case-manager/feed, /teacher/feed, /specialist/feed, /admin/feed,
// /audit/feed. Cycle 79 fanned out the activity-feed pattern fast and
// landed near-twin copies of the same five helpers on every page:
// describeAuditAction, iconFor*, titleFor*, BUCKET_COPY, bucketByTime.
// One source of truth keeps the staff-voice and family-voice projections
// in lockstep when a new audit verb lights up — a forgotten case on
// one persona used to drift silently across cycles.
//
// Audience axis. Two registers — `"family"` (parent feed) and `"staff"`
// (case-manager, teacher, specialist, admin, audit). Family voice
// avoids acronyms ("letter" not "PWN", "permission" not "consent",
// "meeting" not "ARD"); staff voice keeps the dotted action verbs the
// CM cockpit reads ("PWN delivered to family", "ARD reached
// consensus"). The same FeedItem flows through both registers; only the
// projection text + a couple of icon choices differ.
//
// Time bucketing axis. All six pages collapse to the same four
// buckets — Today / This week / Earlier / Watch — so a parent who also
// holds a staff hat (administrator wearing both, a case manager looking
// at their own child's feed) sees the same "today / this week / earlier
// / watch" framing across surfaces. The bucket labels are
// register-branched (family voice softens "Watch" to a calmer copy);
// the bucket THRESHOLDS are register-invariant so the same row lands in
// the same bucket regardless of which surface read it.

// ── Register ───────────────────────────────────────────────────────────

/**
 * Voice register for the feed projection.
 *
 * - `"family"` — used by /parent/feed. Translates raw audit verbs into
 *   plain-language sentences ("The team sent you a letter about a
 *   change"); never leaks acronyms (PWN / ARD / REED / FBA / MDR) to a
 *   guardian.
 * - `"staff"` — used by /case-manager/feed, /teacher/feed,
 *   /specialist/feed, /admin/feed, /audit/feed. Acronyms ride free;
 *   verbs stay concise ("PWN delivered to family", "ARD reached
 *   consensus") so a cockpit scanner reads at glance.
 */
export type FeedRegister = "family" | "staff";

// ── Bucketing ──────────────────────────────────────────────────────────

/**
 * The four time buckets every feed surface sorts into. The thresholds
 * are anchored to midnight local (see {@link bucketFeedItemByTime}) so
 * a row's bucket is stable across renders within a single calendar day.
 *
 * - `today` — since midnight local.
 * - `this_week` — older than today, within the last 7 days.
 * - `earlier` — older than this week, within the last 30 days.
 * - `watch` — older than 30 days. Kept on the strip as a calm count so
 *   the cockpit can confirm nothing is rotting in the deep tail.
 */
export const TIME_BUCKETS = [
  "today",
  "this_week",
  "earlier",
  "watch",
] as const;

export type FeedBucket = (typeof TIME_BUCKETS)[number];

/**
 * Bucket-label copy in the requested voice register. Family voice
 * softens "Watch" ("Older — still here when you need it") because the
 * staff-voice cue ("Older than a month — keep an eye") reads as a CM-to-CM
 * trigger to triage; a guardian doesn't have a triage motion.
 *
 * The sub-line is shared chrome (printed beneath the bucket label) and
 * stays neutral across registers — the calendar-bucket meaning is the
 * same on both sides.
 */
export const BUCKET_LABELS: Record<
  FeedRegister,
  Record<FeedBucket, { label: string; sub: string }>
> = {
  family: {
    today: {
      label: "Today",
      sub: "What happened since midnight.",
    },
    this_week: {
      label: "Earlier this week",
      sub: "The last seven days.",
    },
    earlier: {
      label: "Earlier",
      sub: "The last thirty days.",
    },
    watch: {
      label: "Older",
      sub: "More than a month ago.",
    },
  },
  staff: {
    today: {
      label: "Today",
      sub: "Activity since midnight.",
    },
    this_week: {
      label: "This week",
      sub: "The last seven days.",
    },
    earlier: {
      label: "Earlier",
      sub: "The last thirty days.",
    },
    watch: {
      label: "Watch",
      sub: "Older than a month — keep an eye.",
    },
  },
};

/**
 * Minimal shape the bucketing function needs — anything with an `at:
 * Date` slots in. Each persona page derives its FeedItem from
 * `services.feed.listForPersona`; that shape satisfies this constraint
 * without an explicit cast.
 */
interface BucketableItem {
  at: Date;
}

/**
 * Bucket a single feed item by its `at` timestamp relative to `now`.
 * Thresholds are anchored to midnight local so the bucket assignment is
 * stable across renders within a single calendar day — without
 * midnight-anchoring, a row at 11:59 PM would jump from "today" to
 * "this_week" at midnight even though no new audit data arrived.
 *
 * The thresholds are register-invariant: the same row lands in the
 * same bucket on the parent feed and the case-manager feed.
 */
export function bucketFeedItemByTime(at: Date, now: Date): FeedBucket {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const thirtyDaysAgo = new Date(startOfToday);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  if (at >= startOfToday) return "today";
  if (at >= sevenDaysAgo) return "this_week";
  if (at >= thirtyDaysAgo) return "earlier";
  return "watch";
}

/**
 * Bucket a list of items into the four time buckets in one pass. Returns
 * a `Record<FeedBucket, T[]>` so the caller can read counts per bucket
 * (for the DigestStrip) and iterate within each bucket (for the
 * per-bucket Section) without re-scanning the list.
 *
 * Generic in the item type so each persona page can pass its own
 * enriched row shape; the only constraint is `at: Date`.
 */
export function groupFeedItemsByTime<T extends BucketableItem>(
  items: readonly T[],
  now: Date = new Date(),
): Record<FeedBucket, T[]> {
  const today: T[] = [];
  const thisWeek: T[] = [];
  const earlier: T[] = [];
  const watch: T[] = [];
  for (const item of items) {
    const bucket = bucketFeedItemByTime(item.at, now);
    if (bucket === "today") today.push(item);
    else if (bucket === "this_week") thisWeek.push(item);
    else if (bucket === "earlier") earlier.push(item);
    else watch.push(item);
  }
  return { today, this_week: thisWeek, earlier, watch };
}

// ── Audit-action description ───────────────────────────────────────────

/**
 * Renderable description of one audit-event row — the row's icon + its
 * short title in the requested voice register.
 *
 * The shape is shared across the family and staff surfaces; the
 * register decides which sentence the title reads as. Icons are mostly
 * register-invariant (a calendar is a calendar) but family voice
 * collapses a couple of overloaded staff icons to a calmer choice
 * (FileText for letters instead of FileCheck for PWN-delivered).
 */
export interface AuditActionDescription {
  Icon: LucideIcon;
  title: string;
}

/**
 * Plain-language description of an audit event for the requested
 * audience register. The (action, resourceKind) pair is the
 * discriminator — the audit vocabulary uses dotted action names
 * (e.g., "pwn.delivered", "consent.received") so the switch reads
 * top-down with the most common verbs first.
 *
 * Conservative fallback: when an action isn't yet mapped, the title
 * reads as a calm "The team made an update about {kind}" (family) or a
 * dotted-pretty form like "Notice: delivered" (staff) rather than
 * leaking the raw dotted vocabulary or crashing the row. A red-team
 * pass can grep for the fallback strings in real captures to detect
 * un-translated verbs before they reach a guardian at scale.
 */
export function describeAuditAction(
  action: string,
  resourceKind: string,
  register: FeedRegister,
): AuditActionDescription {
  if (register === "family") {
    return describeAuditActionForFamily(action, resourceKind);
  }
  return describeAuditActionForStaff(action);
}

// ── Family-voice projection ────────────────────────────────────────────

function describeAuditActionForFamily(
  action: string,
  resourceKind: string,
): AuditActionDescription {
  // Prior-written-notice family voice — "letter" everywhere; never "PWN".
  if (action.startsWith("pwn.delivered")) {
    return {
      Icon: FileText,
      title: "The team sent you a letter about a change.",
    };
  }
  if (action.startsWith("pwn.acknowledged")) {
    return {
      Icon: FileText,
      title: "Your acknowledgement of a letter was recorded.",
    };
  }
  if (action.startsWith("pwn.")) {
    return { Icon: FileText, title: "The team updated a letter to you." };
  }

  // Consent family voice — "permission" not "consent".
  if (action.startsWith("consent.received") || action === "consent.granted") {
    return { Icon: ShieldCheck, title: "Your permission was recorded." };
  }
  if (action.startsWith("consent.refused")) {
    return {
      Icon: ShieldCheck,
      title: "Your decision to decline was recorded.",
    };
  }
  if (action.startsWith("consent.requested")) {
    return { Icon: ShieldCheck, title: "The team asked for your permission." };
  }
  if (action.startsWith("consent.revoked")) {
    return {
      Icon: ShieldCheck,
      title: "Your decision to withdraw permission was recorded.",
    };
  }

  // Evaluation family voice — "assessment" not "evaluation"; "report"
  // not "REED".
  if (
    action.startsWith("evaluation.created") ||
    action.startsWith("evaluation.opened")
  ) {
    return { Icon: Sparkles, title: "The team started a new assessment." };
  }
  if (action.startsWith("evaluation.reed")) {
    return {
      Icon: Sparkles,
      title: "The team finished planning the assessment.",
    };
  }
  if (action.startsWith("evaluation.report_finalized")) {
    return { Icon: Sparkles, title: "An assessment report was finished." };
  }
  if (action.startsWith("evaluation.eligibility")) {
    return { Icon: Sparkles, title: "An eligibility decision was made." };
  }
  if (action.startsWith("evaluation.")) {
    return {
      Icon: Sparkles,
      title: "The team made an update to an assessment.",
    };
  }

  // Meeting family voice — "meeting" reads natural already; just no ARD.
  if (
    action.startsWith("meeting.scheduled") ||
    action.startsWith("meeting.notice_sent")
  ) {
    return { Icon: CalendarCheck, title: "A meeting was scheduled." };
  }
  if (action.startsWith("meeting.convened")) {
    return { Icon: CalendarCheck, title: "A meeting was held." };
  }
  if (
    action.startsWith("meeting.finalized") ||
    action.startsWith("meeting.consensus")
  ) {
    return {
      Icon: CalendarCheck,
      title: "The team finished a meeting and recorded the outcome.",
    };
  }
  if (action.startsWith("ard.recess")) {
    return {
      Icon: CalendarCheck,
      title: "A meeting was paused so the team can keep working on the plan.",
    };
  }
  if (action.startsWith("ard.reconvened")) {
    return {
      Icon: CalendarCheck,
      title: "The paused meeting was scheduled to continue.",
    };
  }
  if (action.startsWith("ard.")) {
    return { Icon: CalendarCheck, title: "The team updated a meeting." };
  }
  if (action.startsWith("meeting.")) {
    return { Icon: CalendarCheck, title: "The team updated a meeting." };
  }

  // IEP / amendment family voice — "the plan" not "IEP".
  if (
    action.startsWith("iep.created") ||
    action.startsWith("iep.version_created")
  ) {
    return { Icon: FileSignature, title: "A new plan was drafted." };
  }
  if (
    action.startsWith("iep.finalized") ||
    action.startsWith("iep.effective")
  ) {
    return {
      Icon: FileSignature,
      title: "Your child's plan is now in effect.",
    };
  }
  if (action.startsWith("amendment.signed")) {
    return { Icon: FileSignature, title: "A change to the plan was signed." };
  }
  if (action.startsWith("amendment.revoked")) {
    return {
      Icon: FileSignature,
      title: "A change to the plan was withdrawn.",
    };
  }
  if (action.startsWith("amendment.")) {
    return { Icon: FileSignature, title: "A change to the plan was logged." };
  }
  if (action.startsWith("iep.")) {
    return { Icon: FileSignature, title: "The team updated the plan." };
  }

  // Goal / support / service / progress family voice.
  if (action.startsWith("goal.created")) {
    return { Icon: Activity, title: "A new goal was added to the plan." };
  }
  if (action.startsWith("goal.updated")) {
    return { Icon: Activity, title: "A goal on the plan was updated." };
  }
  if (action.startsWith("support.")) {
    return { Icon: Activity, title: "A support on the plan was updated." };
  }
  if (action.startsWith("service.")) {
    return { Icon: Activity, title: "A service on the plan was updated." };
  }
  if (action.startsWith("progress.")) {
    return { Icon: Activity, title: "A progress note was added." };
  }

  // Discipline family voice — "discipline review" not "MDR".
  if (action.startsWith("discipline.manifestation_signed")) {
    return { Icon: ShieldCheck, title: "A discipline review was completed." };
  }
  if (action.startsWith("discipline.manifestation")) {
    return { Icon: ShieldCheck, title: "A discipline review was scheduled." };
  }
  if (action.startsWith("discipline.iaes")) {
    return {
      Icon: ShieldCheck,
      title:
        "A change in school placement during a discipline period was recorded.",
    };
  }
  if (action.startsWith("discipline.restraint")) {
    return { Icon: ShieldCheck, title: "A behavior incident was documented." };
  }
  if (action.startsWith("discipline.incident")) {
    return { Icon: ShieldCheck, title: "A discipline incident was logged." };
  }
  if (action.startsWith("discipline.")) {
    return { Icon: ShieldCheck, title: "A discipline event was logged." };
  }

  // Notice / records-request family voice.
  if (action.startsWith("notice.acknowledged")) {
    return {
      Icon: Mail,
      title: "Your acknowledgement of a notice was recorded.",
    };
  }
  if (action.startsWith("notice.")) {
    return { Icon: Mail, title: "The team sent you a notice." };
  }
  if (action.startsWith("records_request.")) {
    return { Icon: Mail, title: "Your records request was updated." };
  }

  // Section 504 family voice — "support plan" not "504 plan" in chrome.
  if (action.startsWith("section504.finalized")) {
    return { Icon: FileSignature, title: "A support plan is now in effect." };
  }
  if (action.startsWith("section504.")) {
    return { Icon: FileSignature, title: "A support plan was updated." };
  }

  // Transition / transfer family voice.
  if (action.startsWith("transition.transfer_of_rights")) {
    return {
      Icon: Mail,
      title: "A notice about your child's rights at age 18 was sent.",
    };
  }
  if (action.startsWith("transfer.")) {
    return {
      Icon: Mail,
      title: "A transfer to or from another district was updated.",
    };
  }

  // Conservative fallback — names the resource kind in plain language
  // rather than the raw enum value. Icon falls through to a calm
  // activity glyph; the family-voice resource label is the next helper.
  return {
    Icon: iconForFamilyResourceKind(resourceKind),
    title: `The team made an update about ${familyResourceKindLabel(resourceKind)}.`,
  };
}

function familyResourceKindLabel(resourceKind: string): string {
  switch (resourceKind) {
    case "student":
      return "your child";
    case "iep_version":
    case "iep":
      return "your child's plan";
    case "goal":
      return "a goal on the plan";
    case "support":
    case "service_plan":
      return "a support on the plan";
    case "meeting":
      return "a meeting";
    case "consent_record":
      return "a permission record";
    case "evaluation":
      return "an assessment";
    case "discipline_incident":
      return "a discipline event";
    case "pwn":
      return "a letter to you";
    default:
      return "the plan";
  }
}

function iconForFamilyResourceKind(resourceKind: string): LucideIcon {
  switch (resourceKind) {
    case "meeting":
      return CalendarCheck;
    case "consent_record":
      return ShieldCheck;
    case "pwn":
      return FileText;
    case "evaluation":
      return Sparkles;
    case "discipline_incident":
      return ShieldCheck;
    default:
      return Activity;
  }
}

// ── Staff-voice projection ─────────────────────────────────────────────

function describeAuditActionForStaff(action: string): AuditActionDescription {
  switch (action) {
    case "pwn.drafted":
      return { Icon: FileEdit, title: "PWN drafted" };
    case "pwn.delivered":
      return { Icon: FileCheck, title: "PWN delivered to family" };
    case "pwn.acknowledged":
      return { Icon: CheckCircle2, title: "PWN acknowledged by family" };
    case "consent.requested":
      return { Icon: Mail, title: "Consent requested from family" };
    case "consent.received":
      return { Icon: CheckCircle2, title: "Consent received from family" };
    case "consent.refused":
      return { Icon: AlertCircle, title: "Consent refused by family" };
    case "ard.scheduled":
    case "meeting.scheduled":
      return { Icon: CalendarClock, title: "Meeting scheduled" };
    case "ard.notice_sent":
      return { Icon: Mail, title: "Meeting notice sent" };
    case "ard.consensus":
      return { Icon: CheckCircle2, title: "ARD reached consensus" };
    case "ard.recess":
      return { Icon: GitBranch, title: "ARD recessed" };
    case "ard.finalized":
      return { Icon: FileCheck, title: "ARD finalized" };
    case "ard.signed":
      return { Icon: PenLine, title: "ARD signed" };
    case "evaluation.started":
      return { Icon: Stethoscope, title: "Evaluation started" };
    case "evaluation.completed":
      return { Icon: Stethoscope, title: "Evaluation completed" };
    case "goal.created":
      return { Icon: Sparkles, title: "Goal created" };
    case "goal.updated":
      return { Icon: FileEdit, title: "Goal updated" };
    case "goal.flagged":
      return { Icon: AlertCircle, title: "Goal flagged for revision" };
    case "manifestation.signed":
      return { Icon: PenLine, title: "Manifestation determination signed" };
    case "discipline.recorded":
      return { Icon: AlertCircle, title: "Discipline incident recorded" };
    default:
      return { Icon: Activity, title: prettyDottedAction(action) };
  }
}

/**
 * Fallback presentation for staff-voice actions not in the explicit
 * switch. Keeps the row readable even when a new action verb lights up
 * before the map grows a case.
 */
function prettyDottedAction(action: string): string {
  const [namespace, ...rest] = action.split(".");
  const verb = rest.join(".").replaceAll("_", " ");
  const namespaceLabels: Record<string, string> = {
    ard: "Meeting",
    pwn: "Notice",
  };
  const prefix =
    namespaceLabels[namespace.toLowerCase()] ??
    (namespace.toUpperCase() === namespace
      ? namespace.toUpperCase()
      : (namespace[0]?.toUpperCase() ?? "") + namespace.slice(1));
  return `${prefix}: ${verb}`;
}

// ── System-message icon mapping ────────────────────────────────────────

/**
 * Icon for a system-message kind. Register-branched: family voice maps
 * pwn_* to a FileText (a "letter") while staff voice uses the same
 * FileCheck (a delivered notice) that the audit-side describeAuditAction
 * uses for "pwn.delivered". The default falls through to MessageSquare
 * (family) or Mail (staff) so an unmapped kind still renders an icon.
 */
export function iconForSystemMessageKind(
  kind: string,
  register: FeedRegister,
): LucideIcon {
  if (kind.startsWith("pwn_")) {
    return register === "family" ? FileText : FileCheck;
  }
  if (kind.startsWith("consent_")) {
    return register === "family" ? ShieldCheck : CheckCircle2;
  }
  if (
    kind.startsWith("evaluation_") ||
    kind === "report_finalized" ||
    kind.startsWith("eligibility_")
  ) {
    return register === "family" ? Sparkles : Stethoscope;
  }
  if (kind.startsWith("meeting_") || kind.startsWith("ard_")) {
    return register === "family" ? CalendarCheck : CalendarClock;
  }
  if (kind.startsWith("amendment_")) {
    return register === "family" ? FileSignature : PenLine;
  }
  if (kind.startsWith("section504_")) {
    return register === "family" ? FileSignature : FileCheck;
  }
  if (
    kind.startsWith("discipline_") ||
    kind === "mdr_scheduled" ||
    kind === "manifestation_signed"
  ) {
    return register === "family" ? ShieldCheck : AlertCircle;
  }
  if (kind === "transfer_notice_sent") {
    return Mail;
  }
  return register === "family" ? MessageSquare : Mail;
}

/**
 * Family-voice title for a system-message kind. Names the broad bucket
 * (Letter / Permission / Assessment / Meeting / Plan / Support plan /
 * Discipline review / Transfer notice / Update) so the row reads
 * naturally; the detail line carries the specifics rendered by
 * renderSystemBodyForAudience.
 */
export function familyTitleForSystemMessageKind(kind: string): string {
  if (kind.startsWith("pwn_")) return "A letter from the team";
  if (kind.startsWith("consent_")) return "Permission update";
  if (
    kind.startsWith("evaluation_") ||
    kind === "report_finalized" ||
    kind.startsWith("eligibility_")
  )
    return "Assessment update";
  if (kind.startsWith("meeting_") || kind.startsWith("ard_"))
    return "Meeting update";
  if (kind.startsWith("amendment_")) return "Plan update";
  if (kind.startsWith("section504_")) return "Support plan update";
  if (
    kind.startsWith("discipline_") ||
    kind === "mdr_scheduled" ||
    kind === "manifestation_signed"
  )
    return "Discipline review update";
  if (kind === "transfer_notice_sent") return "Transfer notice";
  return "Update from the team";
}

/**
 * Forensic-voice title for a system-message kind. Reads as a terse
 * audit log entry ("System: PWN event posted") — used on /audit/feed
 * where the row's job is correlation with the underlying event rather
 * than narrative summary.
 */
export function auditorTitleForSystemMessageKind(kind: string): string {
  if (kind.startsWith("pwn_")) return "System: PWN event posted";
  if (kind.startsWith("consent_")) return "System: consent event posted";
  if (
    kind.startsWith("evaluation_") ||
    kind === "report_finalized" ||
    kind.startsWith("eligibility_")
  )
    return "System: evaluation event posted";
  if (kind.startsWith("meeting_") || kind.startsWith("ard_"))
    return "System: meeting event posted";
  if (kind.startsWith("amendment_")) return "System: amendment posted";
  if (kind.startsWith("section504_")) return "System: §504 event posted";
  if (
    kind.startsWith("discipline_") ||
    kind === "mdr_scheduled" ||
    kind === "manifestation_signed"
  )
    return "System: discipline event posted";
  if (kind === "transfer_notice_sent") return "System: transfer notice";
  return "System message posted";
}
