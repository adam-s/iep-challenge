import {
  Activity,
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FileCheck,
  FileEdit,
  GitBranch,
  Mail,
  PenLine,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { auditorNav } from "../../../lib/auditor-nav";
import { getServices } from "../../../lib/composition";
import { formatRelative } from "../../../lib/messaging-helpers";
import { getCurrentPersona, requirePersonaKind } from "../../../lib/persona";

// Derive the FeedItem union from the live service return type so the
// page stays in lockstep with services.feed.listForPersona without
// requiring a dedicated subpath export from @iep/services.
type ServicesFromComposition = Awaited<ReturnType<typeof getServices>>;
type FeedItem = Awaited<
  ReturnType<ServicesFromComposition["feed"]["listForPersona"]>
>[number];

// Auditor Activity feed — staff-voice timeline of every event on the
// district the auditor can see. The auditor's visibility ceiling is
// "everything"; services.feed.listForPersona treats auditor + admin as
// full-visibility personas internally, so the same call that powers
// /case-manager/feed (scoped to caseload) returns the unfiltered stream
// here.
//
// Composition: two source streams merged into one chronological list —
//   1. audit_logs filtered to domain-meaningful verbs + resource kinds
//   2. system-origin messaging rows (origin = "system")
// Both are read-only here; this surface never mutates.
//
// FERPA §99.32 disclosure-log write fires BEFORE the data fetch (same
// pattern as audit/messages — the auditor's read of the activity stream
// is itself a disclosure event, and the surface's chrome below claims
// every auditor read writes one row; the write order is the load-bearing
// invariant). The catch/rethrow ensures the audit row is the source of
// truth; without it, a silent failure would leak the stream without
// recording the access.
//
// Voice register: staff/auditor — acronyms allowed; bodies render via
// renderSystemBodyForAudience(_, _, "staff") so PWN / ARD / REED read
// the way an auditor expects them on a forensic surface.

const nav = auditorNav;

// Time bucketing thresholds. "Today" = since midnight local; "this week"
// = last 7 days excluding today; "earlier" = last 30 days excluding this
// week; "watch" = beyond 30 days, kept on the strip so the auditor can
// confirm what's accumulating in the deep tail.
const BUCKETS = ["today", "this_week", "earlier", "watch"] as const;
type Bucket = (typeof BUCKETS)[number];

const BUCKET_COPY: Record<Bucket, { label: string; sub: string }> = {
  today: {
    label: "Today",
    sub: "Activity since midnight on the district.",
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
    sub: "Older than a month.",
  },
};

export default async function AuditFeedPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["auditor", "administrator"]);

  const services = await getServices();

  // FERPA §99.32 disclosure-log write. Fires before any data fetch so
  // a write failure is the surface's failure: the auditor cannot read
  // the activity stream without leaving a row in the disclosure log.
  // The chrome below (AccessDisclosure + the description on the
  // PageHeader) claims each auditor read writes a disclosure row; the
  // write order is the load-bearing invariant.
  //
  // resourceKind is `person` with the actor as the resource — the feed
  // listing is a meta-event about the auditor's session, not a read on
  // any single resource. Per-resource disclosure rows are written when
  // the auditor clicks through to a detail surface.
  try {
    await services.audit.emit(services.db, {
      actorPersonId: persona.personId,
      action: "audit.feed_viewed",
      resourceKind: "person",
      resourceId: persona.personId,
    });
  } catch (err) {
    // Rethrow so Next.js surfaces a 500 instead of silently rendering
    // the feed without a disclosure-log row. The chrome asserts every
    // auditor read writes one row; if that write fails, the surface's
    // claim becomes false — abort the render.
    throw err;
  }

  // Auditor visibility is full — the service treats "auditor" as a
  // full-visibility persona and returns every feed-worthy row regardless
  // of caseload scope. Cap at 200; pagination is a follow-up cycle.
  const items = await services.feed.listForPersona(
    services.db,
    persona.personId,
    { limit: 200 },
  );

  const buckets = bucketByTime(items);
  const counts: Record<Bucket, number> = {
    today: buckets.today.length,
    this_week: buckets.this_week.length,
    earlier: buckets.earlier.length,
    watch: buckets.watch.length,
  };

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Audit · Activity"
        title="Every event on the district."
        description="Auditor reads are FERPA disclosure-logged."
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <AccessDisclosure />
        <div className="mt-6">
          <DigestStrip counts={counts} />
        </div>

        {items.length === 0 ? (
          <div className="mt-8">
            <EmptyRow label="No activity recorded on the district yet." />
          </div>
        ) : (
          <>
            <Section bucket="today" items={buckets.today} accent />
            <Section bucket="this_week" items={buckets.this_week} />
            <Section bucket="earlier" items={buckets.earlier} />
            <Section bucket="watch" items={buckets.watch} muted />
          </>
        )}
      </div>
    </AppShell>
  );
}

// Plain-language hint that the auditor's own read is FERPA disclosure-
// logged. Mirrors the AccessDisclosure on /audit/messages so the framing
// is consistent across auditor surfaces — every click here is itself a
// recordable event.
function AccessDisclosure() {
  return (
    <div
      className="rounded-md border px-4 py-3 text-xs leading-relaxed"
      style={{
        borderColor: "var(--shell-hairline)",
        background: "#fafaff",
        color: "var(--shell-muted)",
      }}
    >
      <span style={{ color: "var(--shell-ink)", fontWeight: 500 }}>
        Audit access is FERPA disclosure-logged.
      </span>{" "}
      Opening the activity feed records a disclosure row under FERPA §99.32.
      Auditor reads are a lawful basis under the audit-purpose carve-out;
      the log captures who reviewed the stream, and when.
    </div>
  );
}

// ── DigestStrip — 4-cell count strip at the top ────────────────────────
//
// Mirrors the case-manager feed's DigestStrip so an auditor moving
// between cockpit and audit surfaces sees the same shape. Accent on
// "Today"; "Watch" lights up muted-warn when non-zero so accumulating
// old activity is visible at a glance.

function DigestStrip({ counts }: { counts: Record<Bucket, number> }) {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
      aria-label="Activity volume"
    >
      <div className="grid grid-cols-2 md:grid-cols-4">
        <DigestCell
          tone="today"
          label="Today"
          value={String(counts.today)}
          sub="Activity since midnight."
        />
        <DigestCell
          label="This week"
          value={String(counts.this_week)}
          sub="Past seven days."
        />
        <DigestCell
          label="Earlier"
          value={String(counts.earlier)}
          sub="Past thirty days."
        />
        <DigestCell
          label="Watch"
          value={String(counts.watch)}
          sub="Older than a month."
          muted={counts.watch === 0}
          warn={counts.watch > 0}
        />
      </div>
    </section>
  );
}

function DigestCell({
  label,
  value,
  sub,
  tone,
  muted,
  warn,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "today";
  muted?: boolean;
  warn?: boolean;
}) {
  const accent = tone === "today";
  return (
    <div
      className="border-b border-r px-5 py-4 last:border-r-0 md:border-b-0"
      style={{
        borderColor: "var(--shell-hairline)",
        background: accent
          ? "#fafaff"
          : warn
            ? "var(--shell-tint-soon-bg)"
            : "#ffffff",
      }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{
          color: accent
            ? "var(--shell-accent)"
            : warn
              ? "var(--shell-tint-soon-fg)"
              : "var(--shell-muted)",
        }}
      >
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span
          className="font-mono text-2xl font-semibold tabular-nums"
          style={{
            color: muted
              ? "var(--shell-muted)"
              : warn
                ? "var(--shell-tint-soon-fg)"
                : "var(--shell-ink)",
          }}
        >
          {value}
        </span>
      </div>
      <p
        className="mt-1 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {sub}
      </p>
    </div>
  );
}

// ── Section — one bucket of feed rows ──────────────────────────────────

function Section({
  bucket,
  items,
  accent,
  muted,
}: {
  bucket: Bucket;
  items: FeedItem[];
  accent?: boolean;
  muted?: boolean;
}) {
  if (items.length === 0) return null;
  const copy = BUCKET_COPY[bucket];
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
            {copy.label}{" "}
            <span
              className="ml-1 font-mono text-sm"
              style={{ color: "var(--shell-muted)" }}
            >
              ({items.length})
            </span>
          </h2>
          <p className="mt-0.5 text-sm" style={{ color: "var(--shell-muted)" }}>
            {copy.sub}
          </p>
        </div>
      </header>
      <ol
        className="mt-3 overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {items.map((item, i) => (
          <li
            key={feedItemKey(item, i)}
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <FeedRow item={item} accent={accent} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function feedItemKey(item: FeedItem, index: number): string {
  if (item.kind === "audit_event") {
    return `audit-${item.action}-${item.resourceId}-${index}`;
  }
  return `sysmsg-${item.messageId}-${index}`;
}

// ── FeedRow — one event ────────────────────────────────────────────────
//
// Icon + title + resource pointer + relative time. Audit events route to
// the auditor's resource-drilldown surface when one exists; system
// messages route into the auditor's thread-detail view. When no
// click-through is wired the row renders as a quiet, non-interactive div
// so the information is still visible.

function FeedRow({ item, accent }: { item: FeedItem; accent?: boolean }) {
  const { Icon, title } = describeFeedItem(item);
  const at = formatRelative(item.at, {
    includeYesterday: false,
    dayThreshold: 30,
  });
  const href = hrefForFeedItem(item);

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
          <ResourcePointer item={item} />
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
            {item.kind === "audit_event" && item.actorPersonId ? (
              <>
                <span>·</span>
                <span>
                  Actor{" "}
                  <Link
                    href={`/audit/actor/${item.actorPersonId}`}
                    className="font-mono text-[11px] underline-offset-2 hover:underline"
                  >
                    {item.actorPersonId.slice(0, 8)}
                  </Link>
                </span>
              </>
            ) : null}
            {item.kind === "audit_event" && !item.actorPersonId ? (
              <>
                <span>·</span>
                <span>System</span>
              </>
            ) : null}
            {item.kind === "system_message" ? (
              <>
                <span>·</span>
                <span>System message</span>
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

// Render a small pointer beneath the title naming the resource the row
// is about. Auditor voice — we expose the kind + a truncated id so a
// reviewer can correlate the row with the resource-drilldown surface
// without leaking PII into the listing.
function ResourcePointer({ item }: { item: FeedItem }) {
  if (item.kind === "audit_event") {
    return (
      <p
        className="mt-0.5 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {prettyResourceKind(item.resourceKind)}{" "}
        <span className="font-mono text-[12px]">
          {item.resourceId.slice(0, 8)}
        </span>
        {item.studentId ? (
          <>
            {" · student "}
            <span className="font-mono text-[12px]">
              {item.studentId.slice(0, 8)}
            </span>
          </>
        ) : null}
      </p>
    );
  }
  // system_message — render the persisted body as-is. The auditor's
  // forensic view exposes the body the auto-poster wrote (voice as-
  // stored), so reviewers see exactly what the family/staff audience
  // received. Voice re-rendering happens on family/CM-facing surfaces;
  // here the persisted text IS the evidence.
  return (
    <p
      className="mt-0.5 text-sm leading-relaxed"
      style={{ color: "var(--shell-muted)" }}
    >
      {item.body}
    </p>
  );
}

function prettyResourceKind(kind: string): string {
  switch (kind) {
    case "student":
      return "Student";
    case "iep_version":
      return "Plan version";
    case "meeting":
      return "Meeting";
    case "consent_record":
      return "Consent record";
    case "communication_thread":
      return "Thread";
    case "evidence":
      return "Evidence";
    case "goal":
      return "Goal";
    case "support":
      return "Support";
    case "person":
      return "Person";
    default:
      return kind;
  }
}

// ── Describing one row ─────────────────────────────────────────────────
//
// Map a FeedItem to (icon, title). Staff/auditor voice: acronyms OK,
// concise verbs. Mirrors the case-manager feed's describeFeedItem so the
// row reads the same way across cockpit and audit. Unknown actions fall
// back to a pretty-printed dotted form so the row still renders.

function describeFeedItem(item: FeedItem): {
  Icon: LucideIcon;
  title: string;
} {
  if (item.kind === "system_message") {
    return { Icon: Mail, title: titleForSystemKind(item.systemKind) };
  }
  return describeAuditAction(item.action);
}

function describeAuditAction(action: string): {
  Icon: LucideIcon;
  title: string;
} {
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
      return { Icon: Activity, title: prettyAction(action) };
  }
}

function titleForSystemKind(kind: string): string {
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

// Fallback presentation for actions not in the explicit switch. Keeps
// the row readable when a new action verb lights up before the map
// grows a case.
function prettyAction(action: string): string {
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

// ── Click-through routing ──────────────────────────────────────────────
//
// Auditor surfaces are sparse — when a resource-drilldown view exists,
// link to it; otherwise drop to the resource-by-kind index. The
// generic `/audit/resource/[kind]/[id]` route covers the long tail.

function hrefForFeedItem(item: FeedItem): string | null {
  if (item.kind === "system_message") {
    return `/audit/messages/${item.threadId}`;
  }
  // For audit events, the generic resource-drilldown route is the
  // forensic landing. We avoid hard-coding per-kind aliases here;
  // /audit/resource/[kind]/[id] already routes the long tail.
  return `/audit/resource/${item.resourceKind}/${item.resourceId}`;
}

// ── Time bucketing ─────────────────────────────────────────────────────
//
// Identical thresholds to /case-manager/feed so the mental model carries
// across the cockpit and the audit surface.

function bucketByTime(items: readonly FeedItem[]): Record<Bucket, FeedItem[]> {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const thirtyDaysAgo = new Date(startOfToday);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const today: FeedItem[] = [];
  const thisWeek: FeedItem[] = [];
  const earlier: FeedItem[] = [];
  const watch: FeedItem[] = [];
  for (const item of items) {
    if (item.at >= startOfToday) today.push(item);
    else if (item.at >= sevenDaysAgo) thisWeek.push(item);
    else if (item.at >= thirtyDaysAgo) earlier.push(item);
    else watch.push(item);
  }
  return { today, this_week: thisWeek, earlier, watch };
}
