import type { Services } from "@iep/services";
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
import { caseManagerNav } from "../../../lib/case-manager-nav";
import { getServices } from "../../../lib/composition";
import {
  formatRelative,
  renderSystemBodyForAudience,
} from "../../../lib/messaging-helpers";
import { getCurrentPersona, requirePersonaKind } from "../../../lib/persona";

// Case-manager Activity feed — staff-voice mirror of /parent/feed. One
// stream of audit events + system messages that touched the caseload,
// time-bucketed (Today / This week / Earlier / Watch) so a CM can scan
// what moved this morning vs. what's been sitting.
//
// Data source is `services.feed.listForPersona` (cycle 78): one merged
// stream of rights-gated audit events + system-origin messages. The
// service emits the discriminated `FeedItem` union imported above; this
// page projects each row onto an icon + staff-voice title and groups by
// recency bucket.
//
// Voice register: staff. Acronyms OK; bodies render via
// renderSystemBodyForAudience(_, _, "staff") so PWN / ARD / REED read
// the way a CM expects them on the cockpit.

const nav = caseManagerNav;

// Derive the FeedItem shape from the composed service signature so the
// page stays in lockstep with `services.feed.listForPersona` without
// reaching into a subpath import.
type FeedItem = Awaited<
  ReturnType<Services["feed"]["listForPersona"]>
>[number];

// Bucketing thresholds. "Today" = since midnight local; "this week" =
// last 7 days excluding today; "earlier" = last 30 days excluding this
// week; "watch" = beyond 30 days, kept on the strip as a calm count so
// a CM can confirm there's nothing rotting in the deep tail.
const BUCKETS = ["today", "this_week", "earlier", "watch"] as const;
type Bucket = (typeof BUCKETS)[number];

const BUCKET_COPY: Record<Bucket, { label: string; sub: string }> = {
  today: {
    label: "Today",
    sub: "Activity since midnight on your caseload.",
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
};

export default async function CaseManagerFeedPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const services = await getServices();

  const items = await services.feed.listForPersona(
    services.db,
    persona.personId,
    { limit: 50 },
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
        eyebrow="Case manager · Activity"
        title="Activity on your caseload"
        description="Audit events and system messages across students in your scope. One stream, time-bucketed; click through to the surface that owns each event."
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <DigestStrip counts={counts} />

        {items.length === 0 ? (
          <div className="mt-8">
            <EmptyRow label="No activity on your caseload yet today." />
          </div>
        ) : (
          <>
            <Section
              bucket="today"
              items={buckets.today}
              accent
            />
            <Section bucket="this_week" items={buckets.this_week} />
            <Section bucket="earlier" items={buckets.earlier} />
            <Section bucket="watch" items={buckets.watch} muted />
          </>
        )}
      </div>
    </AppShell>
  );
}

// ── DigestStrip — 4-cell count strip at the top ────────────────────────
//
// Visually mirrors the prototype's queue/page DigestStrip (4 cells,
// accent on "Today"). Intent palette is restrained: "today" lights up in
// shell-accent (the indigo); the rest stay neutral so the cockpit doesn't
// scream when a quiet morning has zero overdue work. A non-zero "Watch"
// count gets a muted-warn treatment because old activity that hasn't
// been triaged is the kind of thing that quietly rots.

function DigestStrip({
  counts,
}: {
  counts: Record<Bucket, number>;
}) {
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

// ── Row key + href derivation ──────────────────────────────────────────
//
// The service-level FeedItem has stable identifiers per branch
// (audit_event: action + resourceId + occurredAt; system_message:
// messageId) but no single `id` field. The key helper stitches that
// together so React reconciliation stays stable across renders.

function feedItemKey(item: FeedItem, index: number): string {
  if (item.kind === "audit_event") {
    return `audit-${item.action}-${item.resourceId}-${index}`;
  }
  return `sysmsg-${item.messageId}`;
}

// Map a FeedItem to a CM-side click-through. System messages always
// route to the thread surface; audit events route to the resource-kind
// surface that owns the row, falling back to the student dashboard when
// the studentId is known.
function hrefForFeedItem(item: FeedItem): string | null {
  if (item.kind === "system_message") {
    return `/case-manager/messages/${item.threadId}`;
  }
  if (item.action.startsWith("pwn.")) {
    return `/case-manager/pwns/${item.resourceId}`;
  }
  if (item.action.startsWith("consent.")) {
    return item.studentId
      ? `/case-manager/students/${item.studentId}/consents`
      : null;
  }
  if (item.action.startsWith("evaluation.")) {
    return `/case-manager/evaluations/${item.resourceId}`;
  }
  if (item.action.startsWith("meeting.") || item.action.startsWith("ard.")) {
    return `/case-manager/meetings/${item.resourceId}`;
  }
  if (item.action.startsWith("discipline.")) {
    return item.studentId
      ? `/case-manager/students/${item.studentId}/discipline`
      : null;
  }
  if (item.studentId) {
    return `/case-manager/students/${item.studentId}`;
  }
  return null;
}

// ── FeedRow — one event ────────────────────────────────────────────────
//
// Icon + title + relative time. The row is a Link when hrefForFeedItem
// returns a destination; otherwise it renders as a quiet div so the
// information stays visible even when the resource has no detail
// surface yet — a future cycle wires the missing surfaces.

function FeedRow({ item, accent }: { item: FeedItem; accent?: boolean }) {
  const { Icon, title } = describeFeedItem(item);
  const href = hrefForFeedItem(item);
  const at = formatRelative(item.at, {
    includeYesterday: false,
    dayThreshold: 30,
  });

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
            {item.kind === "system_message" ? (
              <>
                <span>·</span>
                <span>System</span>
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

// ── Describing one row ─────────────────────────────────────────────────
//
// Map a FeedItem to (icon, title). Staff voice: acronyms allowed, concise.
// Audit events get a short "what happened" sentence — "PWN delivered",
// "Consent received for evaluation", "Goal updated". System messages
// re-render their body via renderSystemBodyForAudience in staff voice so
// the persisted body never leaks family-voice phrasing into the cockpit.

function describeFeedItem(item: FeedItem): {
  Icon: LucideIcon;
  title: string;
} {
  if (item.kind === "system_message") {
    // The service-level shape doesn't carry the full relatedEvent
    // payload (only the systemKind discriminator + body); the auto-post
    // writers already render the body in the canonical voice for the
    // thread's audience, so we fall back to the persisted body.
    const body = renderSystemBodyForAudience(null, item.body, "staff");
    return { Icon: Mail, title: body };
  }
  return describeAuditAction(item.action);
}

// Map an audit action verb onto a staff-voice sentence + icon. The action
// vocabulary follows the dotted convention used everywhere else
// (`pwn.delivered`, `ard.consensus`, …). Unknown actions fall back to a
// dotted pretty-print so the row still reads.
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

// Fallback presentation for actions not in the explicit map above. Keeps
// the row readable even when a new action verb lights up before this
// switch grows a case.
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

// ── Time bucketing ─────────────────────────────────────────────────────
//
// Identical thresholds to /case-manager/messages so a CM building a
// mental model across the two surfaces sees the same "today / this week
// / older" framing. The fourth "watch" bucket extends past 30 days for
// the Feed since audit events accumulate further back than a typical
// messaging thread does.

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
