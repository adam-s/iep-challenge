import type { Services } from "@iep/services";
import {
  Activity,
  CalendarCheck,
  FileSignature,
  FileText,
  Mail,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { FamilyShell } from "../../../components/shell/family-shell";
import { SectionHeader } from "../../../components/ui/section-header";
import { getServices } from "../../../lib/composition";
import {
  formatRelative,
  renderSystemBodyForAudience,
} from "../../../lib/messaging-helpers";
import { parentNav } from "../../../lib/parent-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// Parent-side "What's new" — the family Feed surface (Batch C1 in
// temp/messages-feed-completion.md). Distinct from /parent/messages,
// which is conversational; this page is a timeline of team-side actions
// the family should know about. Source data is the rights-graph-filtered
// audit stream + system-origin messaging rows, joined behind
// services.feed.listForPersona.
//
// Family voice throughout. Acronyms are translated at render time
// (familyVoiceForAuditEvent below) — a guardian never sees raw PWN /
// ARD / FBA / REED in the feed. Time bucketing follows the family-side
// pattern from messaging-helpers.formatRelative({granularity:"day"}),
// which collapses sub-day deltas to "today" so the headers read as
// natural prose ("Today" / "Earlier this week" / "Older").

const nav = parentNav;

// Derive the FeedItem shape from the composed service signature so the
// page never drifts from what `services.feed.listForPersona` actually
// returns. The service hasn't re-exported the type from the package
// barrel (yet), but the derived shape is the same discriminated union.
type FeedItem = Awaited<
  ReturnType<Services["feed"]["listForPersona"]>
>[number];

// ── Page ───────────────────────────────────────────────────────────────

export default async function ParentFeedPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const services = await getServices();

  const items = await services.feed.listForPersona(
    services.db,
    persona.personId,
    { limit: 50 },
  );

  const buckets = bucketByRecency(items, new Date());

  return (
    <FamilyShell persona={persona} nav={nav}>
      <div
        className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
      >
        <Header />
        {items.length === 0 ? (
          <EmptyState />
        ) : (
          <FeedBuckets buckets={buckets} />
        )}
      </div>
    </FamilyShell>
  );
}

function Header() {
  return (
    <header className="mb-7">
      <div
        className="text-[10px] font-medium uppercase tracking-[0.16em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Family portal
      </div>
      <h1
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 28, color: "var(--shell-ink)" }}
      >
        What&rsquo;s new about your child
      </h1>
      <p
        className="mt-2 max-w-prose text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        We&rsquo;ll let you know here when the team takes an action that
        affects your child&rsquo;s plan.
      </p>
    </header>
  );
}

// ── Bucketing ──────────────────────────────────────────────────────────

interface FeedBucketsShape {
  today: FeedItem[];
  thisWeek: FeedItem[];
  older: FeedItem[];
}

// Bucket the feed into family-voice time sections. "Today" is anything
// whose timestamp falls on the same calendar day as now; "Earlier this
// week" is anything within the last 7 days; "Older" is everything else.
// The buckets are computed off a pinnable `now` so tests + snapshot
// captures stay deterministic.
function bucketByRecency(items: FeedItem[], now: Date): FeedBucketsShape {
  const sorted = [...items].sort((a, b) => b.at.getTime() - a.at.getTime());
  const dayMs = 24 * 60 * 60 * 1000;
  const today: FeedItem[] = [];
  const thisWeek: FeedItem[] = [];
  const older: FeedItem[] = [];
  for (const it of sorted) {
    const ago = now.getTime() - it.at.getTime();
    const days = Math.floor(ago / dayMs);
    if (days < 1) today.push(it);
    else if (days < 7) thisWeek.push(it);
    else older.push(it);
  }
  return { today, thisWeek, older };
}

function FeedBuckets({ buckets }: { buckets: FeedBucketsShape }) {
  return (
    <>
      {buckets.today.length > 0 ? (
        <FeedSection title="Today" items={buckets.today} />
      ) : null}
      {buckets.thisWeek.length > 0 ? (
        <FeedSection title="Earlier this week" items={buckets.thisWeek} />
      ) : null}
      {buckets.older.length > 0 ? (
        <FeedSection title="Older" items={buckets.older} />
      ) : null}
    </>
  );
}

function FeedSection({ title, items }: { title: string; items: FeedItem[] }) {
  const subtitle = `${items.length} ${items.length === 1 ? "update" : "updates"}`;
  return (
    <section className="mb-9">
      <SectionHeader title={title} subtitle={subtitle} />
      <ul
        className="flex flex-col overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {items.map((it, i) => (
          <li
            key={feedItemKey(it, i)}
            className="border-b last:border-b-0"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <FeedRow item={it} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function feedItemKey(item: FeedItem, index: number): string {
  if (item.kind === "audit_event") {
    return `audit-${item.action}-${item.resourceId}-${index}`;
  }
  return `sysmsg-${item.messageId}-${index}`;
}

// ── Row ────────────────────────────────────────────────────────────────

function FeedRow({ item }: { item: FeedItem }) {
  const view = projectFeedItem(item);
  const inner = (
    <>
      <span
        aria-hidden
        className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
        style={{
          background: "#eef0fb",
          color: "var(--shell-accent)",
        }}
      >
        {view.icon}
      </span>
      <div className="min-w-0 flex-1">
        <div
          className="text-sm font-medium leading-snug"
          style={{ color: "var(--shell-ink)" }}
        >
          {view.title}
        </div>
        {view.detail ? (
          <p
            className="mt-0.5 text-xs leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {view.detail}
          </p>
        ) : null}
        <div
          className="mt-1 text-[11px]"
          style={{ color: "var(--shell-muted)" }}
        >
          {formatRelative(item.at, {
            granularity: "day",
            nullLabel: "recently",
            dayThreshold: 30,
          })}
          {view.attribution ? ` · ${view.attribution}` : null}
        </div>
      </div>
    </>
  );

  if (view.href) {
    return (
      <Link
        href={view.href}
        className="flex items-start gap-4 px-4 py-3 transition-colors hover:bg-[#fafaff]"
      >
        {inner}
      </Link>
    );
  }
  return (
    <div className="flex items-start gap-4 px-4 py-3">{inner}</div>
  );
}

// ── View projection ────────────────────────────────────────────────────

interface FeedRowView {
  icon: ReactNode;
  title: string;
  detail: string | null;
  attribution: string | null;
  href: string | null;
}

function projectFeedItem(item: FeedItem): FeedRowView {
  if (item.kind === "system_message") {
    return projectSystemMessage(item);
  }
  return projectAuditEvent(item);
}

function projectSystemMessage(
  item: Extract<FeedItem, { kind: "system_message" }>,
): FeedRowView {
  // The body is rendered in family voice from the structured payload so
  // a guardian never sees staff acronyms in the feed even when the
  // persisted body was authored in staff voice. The service-level feed
  // shape doesn't carry the full relatedEvent payload (only the
  // discriminator + body), so renderSystemBodyForAudience falls back to
  // the persisted body — the auto-post writers already render in the
  // canonical voice for that thread's audience.
  const body = renderSystemBodyForAudience(null, item.body, "family");
  return {
    icon: iconForSystemMessageKind(item.systemKind),
    title: titleForSystemMessageKind(item.systemKind),
    detail: body,
    attribution: "From the team",
    href: `/parent/messages/${item.threadId}`,
  };
}

function projectAuditEvent(
  item: Extract<FeedItem, { kind: "audit_event" }>,
): FeedRowView {
  return {
    icon: iconForAuditAction(item.action, item.resourceKind),
    title: familyVoiceForAuditEvent(item.action, item.resourceKind),
    detail: null,
    // The service returns actorPersonId (a UUID) rather than a resolved
    // display name; a future cycle joins the directory to surface a
    // friendly "From Ms. Chen" attribution. For now the row reads
    // without the attribution suffix.
    attribution: null,
    href: hrefForAuditEvent(item.action, item.resourceKind, item.resourceId),
  };
}

// ── Family voice — audit events ────────────────────────────────────────

/**
 * Plain-language description of an audit event for a family reader. The
 * (action, resourceKind) pair is the discriminator — the audit vocabulary
 * uses dotted action names (e.g., "pwn.delivered", "consent.received") so
 * the switch reads top-down with the most common verbs first.
 *
 * Conservative fallback: when an action isn't yet translated, the row
 * shows "The team made an update to {kind}" rather than leaking the raw
 * dotted vocabulary. A red-team or audit pass can grep for the fallback
 * string in real captures to detect un-translated kinds before they reach
 * a guardian at scale.
 *
 * Defined locally for now; if this map gets reused by /parent surfaces
 * outside the feed (a dashboard activity rail, a per-child timeline), a
 * future cycle lifts it into messaging-helpers.ts alongside
 * `renderSystemBodyForAudience`.
 */
function familyVoiceForAuditEvent(
  action: string,
  resourceKind: string,
): string {
  // Prior-written-notice family voice — "letter" everywhere; never "PWN".
  if (action.startsWith("pwn.delivered")) {
    return "The team sent you a letter about a change.";
  }
  if (action.startsWith("pwn.acknowledged")) {
    return "Your acknowledgement of a letter was recorded.";
  }
  if (action.startsWith("pwn.")) {
    return "The team updated a letter to you.";
  }

  // Consent family voice — "permission" not "consent".
  if (action.startsWith("consent.received") || action === "consent.granted") {
    return "Your permission was recorded.";
  }
  if (action.startsWith("consent.refused")) {
    return "Your decision to decline was recorded.";
  }
  if (action.startsWith("consent.requested")) {
    return "The team asked for your permission.";
  }
  if (action.startsWith("consent.revoked")) {
    return "Your decision to withdraw permission was recorded.";
  }

  // Evaluation family voice — "assessment" not "evaluation" in plain
  // contexts, "report" not "REED".
  if (action.startsWith("evaluation.created") || action.startsWith("evaluation.opened")) {
    return "The team started a new assessment.";
  }
  if (action.startsWith("evaluation.reed")) {
    return "The team finished planning the assessment.";
  }
  if (action.startsWith("evaluation.report_finalized")) {
    return "An assessment report was finished.";
  }
  if (action.startsWith("evaluation.eligibility")) {
    return "An eligibility decision was made.";
  }
  if (action.startsWith("evaluation.")) {
    return "The team made an update to an assessment.";
  }

  // Meeting family voice — "meeting" reads natural already; just no ARD.
  if (action.startsWith("meeting.scheduled") || action.startsWith("meeting.notice_sent")) {
    return "A meeting was scheduled.";
  }
  if (action.startsWith("meeting.convened")) {
    return "A meeting was held.";
  }
  if (action.startsWith("meeting.finalized") || action.startsWith("meeting.consensus")) {
    return "The team finished a meeting and recorded the outcome.";
  }
  if (action.startsWith("ard.recess")) {
    return "A meeting was paused so the team can keep working on the plan.";
  }
  if (action.startsWith("ard.reconvened")) {
    return "The paused meeting was scheduled to continue.";
  }
  if (action.startsWith("ard.")) {
    return "The team updated a meeting.";
  }
  if (action.startsWith("meeting.")) {
    return "The team updated a meeting.";
  }

  // IEP / amendment family voice — "the plan" not "IEP".
  if (action.startsWith("iep.created") || action.startsWith("iep.version_created")) {
    return "A new plan was drafted.";
  }
  if (action.startsWith("iep.finalized") || action.startsWith("iep.effective")) {
    return "Your child's plan is now in effect.";
  }
  if (action.startsWith("amendment.signed")) {
    return "A change to the plan was signed.";
  }
  if (action.startsWith("amendment.revoked")) {
    return "A change to the plan was withdrawn.";
  }
  if (action.startsWith("amendment.")) {
    return "A change to the plan was logged.";
  }
  if (action.startsWith("iep.")) {
    return "The team updated the plan.";
  }

  // Goal / support / service family voice.
  if (action.startsWith("goal.created")) {
    return "A new goal was added to the plan.";
  }
  if (action.startsWith("goal.updated")) {
    return "A goal on the plan was updated.";
  }
  if (action.startsWith("support.")) {
    return "A support on the plan was updated.";
  }
  if (action.startsWith("service.")) {
    return "A service on the plan was updated.";
  }
  if (action.startsWith("progress.")) {
    return "A progress note was added.";
  }

  // Discipline family voice — "discipline review" not "MDR".
  if (action.startsWith("discipline.manifestation_signed")) {
    return "A discipline review was completed.";
  }
  if (action.startsWith("discipline.manifestation")) {
    return "A discipline review was scheduled.";
  }
  if (action.startsWith("discipline.iaes")) {
    return "A change in school placement during a discipline period was recorded.";
  }
  if (action.startsWith("discipline.restraint")) {
    return "A behavior incident was documented.";
  }
  if (action.startsWith("discipline.incident")) {
    return "A discipline incident was logged.";
  }
  if (action.startsWith("discipline.")) {
    return "A discipline event was logged.";
  }

  // Notice / records-request family voice.
  if (action.startsWith("notice.acknowledged")) {
    return "Your acknowledgement of a notice was recorded.";
  }
  if (action.startsWith("notice.")) {
    return "The team sent you a notice.";
  }
  if (action.startsWith("records_request.")) {
    return "Your records request was updated.";
  }

  // Section 504 family voice — "support plan" not "504 plan" in chrome.
  if (action.startsWith("section504.finalized")) {
    return "A support plan is now in effect.";
  }
  if (action.startsWith("section504.")) {
    return "A support plan was updated.";
  }

  // Transition / transfer family voice.
  if (action.startsWith("transition.transfer_of_rights")) {
    return "A notice about your child's rights at age 18 was sent.";
  }
  if (action.startsWith("transfer.")) {
    return "A transfer to or from another district was updated.";
  }

  // Conservative fallback — names the resource kind in plain language
  // rather than the raw enum value.
  return `The team made an update about ${familyResourceKindLabel(resourceKind)}.`;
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

// ── Icon mapping ───────────────────────────────────────────────────────

function iconForAuditAction(action: string, resourceKind: string): ReactNode {
  if (action.startsWith("pwn.")) {
    return <FileText size={16} strokeWidth={1.75} />;
  }
  if (action.startsWith("consent.")) {
    return <ShieldCheck size={16} strokeWidth={1.75} />;
  }
  if (action.startsWith("evaluation.")) {
    return <Sparkles size={16} strokeWidth={1.75} />;
  }
  if (action.startsWith("meeting.") || action.startsWith("ard.")) {
    return <CalendarCheck size={16} strokeWidth={1.75} />;
  }
  if (action.startsWith("notice.")) {
    return <Mail size={16} strokeWidth={1.75} />;
  }
  if (action.startsWith("amendment.") || action.startsWith("iep.")) {
    return <FileSignature size={16} strokeWidth={1.75} />;
  }
  if (action.startsWith("section504.")) {
    return <FileSignature size={16} strokeWidth={1.75} />;
  }
  // Fall back on the resource kind when the action vocabulary doesn't
  // give us a clear icon — keeps unmapped rows from collapsing into a
  // generic Activity glyph.
  if (resourceKind === "meeting") {
    return <CalendarCheck size={16} strokeWidth={1.75} />;
  }
  if (resourceKind === "consent_record") {
    return <ShieldCheck size={16} strokeWidth={1.75} />;
  }
  return <Activity size={16} strokeWidth={1.75} />;
}

function iconForSystemMessageKind(kind: string): ReactNode {
  if (kind.startsWith("pwn_")) {
    return <FileText size={16} strokeWidth={1.75} />;
  }
  if (kind.startsWith("consent_")) {
    return <ShieldCheck size={16} strokeWidth={1.75} />;
  }
  if (kind.startsWith("evaluation_") || kind.startsWith("eligibility_") || kind === "report_finalized") {
    return <Sparkles size={16} strokeWidth={1.75} />;
  }
  if (kind.startsWith("meeting_") || kind.startsWith("ard_")) {
    return <CalendarCheck size={16} strokeWidth={1.75} />;
  }
  if (kind.startsWith("amendment_")) {
    return <FileSignature size={16} strokeWidth={1.75} />;
  }
  if (kind.startsWith("section504_")) {
    return <FileSignature size={16} strokeWidth={1.75} />;
  }
  if (kind.startsWith("discipline_") || kind === "mdr_scheduled" || kind === "manifestation_signed") {
    return <ShieldCheck size={16} strokeWidth={1.75} />;
  }
  if (kind === "transfer_notice_sent") {
    return <Mail size={16} strokeWidth={1.75} />;
  }
  return <MessageSquare size={16} strokeWidth={1.75} />;
}

function titleForSystemMessageKind(kind: string): string {
  // System messages already render their body in family voice from the
  // payload, so the row title just names the broad bucket and the
  // detail line carries the specifics.
  if (kind.startsWith("pwn_")) return "A letter from the team";
  if (kind.startsWith("consent_")) return "Permission update";
  if (kind.startsWith("evaluation_") || kind === "report_finalized" || kind.startsWith("eligibility_"))
    return "Assessment update";
  if (kind.startsWith("meeting_") || kind.startsWith("ard_")) return "Meeting update";
  if (kind.startsWith("amendment_")) return "Plan update";
  if (kind.startsWith("section504_")) return "Support plan update";
  if (kind.startsWith("discipline_") || kind === "mdr_scheduled" || kind === "manifestation_signed")
    return "Discipline review update";
  if (kind === "transfer_notice_sent") return "Transfer notice";
  return "Update from the team";
}

// ── Click-through routing ──────────────────────────────────────────────

function hrefForAuditEvent(
  action: string,
  resourceKind: string,
  resourceId: string,
): string | null {
  // Route the row to the family-facing surface that displays the
  // affected resource. Where no parent-facing detail surface exists yet,
  // return null so the row renders without a link — the row still reads
  // as a useful "this happened" signal.
  if (action.startsWith("pwn.") || resourceKind === "pwn") {
    return `/parent/pwns/${resourceId}`;
  }
  if (action.startsWith("notice.")) {
    return `/parent/notices/${resourceId}`;
  }
  if (action.startsWith("consent.") || resourceKind === "consent_record") {
    return "/parent/consents";
  }
  if (action.startsWith("meeting.") || action.startsWith("ard.") || resourceKind === "meeting") {
    return `/parent/meetings/${resourceId}`;
  }
  if (action.startsWith("amendment.") || action.startsWith("iep.")) {
    return "/parent/plan";
  }
  if (action.startsWith("section504.")) {
    return "/parent/plan";
  }
  if (action.startsWith("goal.") || action.startsWith("support.") || action.startsWith("service.")) {
    return "/parent/plan";
  }
  if (action.startsWith("progress.")) {
    return "/parent/progress";
  }
  if (action.startsWith("records_request.")) {
    return "/parent/records-request";
  }
  return null;
}

// ── Empty state ────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div
      className="rounded-lg border bg-white px-5 py-6 text-sm leading-relaxed"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-ink)",
      }}
    >
      <p className="font-medium">Nothing new right now.</p>
      <p className="mt-1" style={{ color: "var(--shell-muted)" }}>
        We&rsquo;ll show updates here when the team works on your child&rsquo;s
        plan.
      </p>
    </div>
  );
}
