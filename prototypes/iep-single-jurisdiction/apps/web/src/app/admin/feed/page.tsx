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
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  formatRelative,
  renderSystemBodyForAudience,
} from "../../../lib/messaging-helpers";
import { getCurrentPersona, requirePersonaKind } from "../../../lib/persona";

// Admin Activity feed — district lens. Same shape as /case-manager/feed
// (cycle 78) but with the admin nav, district-voice eyebrow, and an
// admin-relevant empty state. Administrators sit on the
// ROLES_FULL_VISIBILITY list inside @iep/domain/rights, so
// services.feed.listForPersona returns every audit event + every
// system-origin message district-wide for this persona — no per-student
// scope gate. The same time-bucketing (Today / This week / Earlier /
// Watch) keeps the cockpit scan-friendly even when the volume is large.
//
// Voice register: staff. Acronyms allowed; bodies render via
// renderSystemBodyForAudience(_, _, "staff") so PWN / ARD / REED read
// the way an admin expects them.

const nav = adminNav;

// ── FeedItem (projection used by this page) ────────────────────────────
//
// Enriches the raw @iep/services FeedItem with display names + href so
// rows can render with student and actor labels and click through to
// the surface that owns the event. The discriminated-union shape mirrors
// /case-manager/feed so the row components stay in lockstep.
type FeedItem =
  | {
      kind: "audit_event";
      id: string;
      at: Date;
      action: string;
      resourceKind: string;
      resourceId: string;
      actorPersonId: string | null;
      actorDisplay: string | null;
      studentId: string | null;
      studentDisplay: string | null;
      href: string | null;
    }
  | {
      kind: "system_message";
      id: string;
      at: Date;
      threadId: string;
      body: string;
      relatedEvent: unknown;
      studentId: string | null;
      studentDisplay: string | null;
      href: string;
    };

// Bucketing thresholds. Identical to the CM feed (cycle 78) so an admin
// drilling from the district lens into a CM cockpit sees the same
// "today / this week / older" framing. The fourth "watch" bucket extends
// past 30 days since audit events accumulate further back than a typical
// messaging thread does.
const BUCKETS = ["today", "this_week", "earlier", "watch"] as const;
type Bucket = (typeof BUCKETS)[number];

const BUCKET_COPY: Record<Bucket, { label: string; sub: string }> = {
  today: {
    label: "Today",
    sub: "Activity across the district since midnight.",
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

export default async function AdminFeedPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();

  // Live-wire to services.feed.listForPersona. Administrators are on
  // the ROLES_FULL_VISIBILITY list inside @iep/domain/rights, so the
  // feed service returns every audit event + every system message
  // district-wide for this persona — full visibility flows through the
  // same helper used by scoped personas.
  const items = await services.feed.listForPersona(
    services.db,
    persona,
    { limit: 50 },
  );

  // Resolve display names in one batched round-trip per kind. The raw
  // FeedItem from @iep/services carries IDs only; the page enriches with
  // student + actor labels so rows render without per-row queries.
  const studentIds = Array.from(
    new Set(
      items.flatMap((i) => (i.studentId ? [i.studentId] : [])),
    ),
  );
  const actorIds = Array.from(
    new Set(
      items.flatMap((i) =>
        i.kind === "audit_event" && i.actorPersonId ? [i.actorPersonId] : [],
      ),
    ),
  );

  const [studentRows, actorRows] = await Promise.all([
    studentIds.length > 0
      ? services.students.listStudentsById(services.db, studentIds)
      : Promise.resolve([]),
    actorIds.length > 0
      ? services.directory.listUsersById(services.db, actorIds)
      : Promise.resolve([]),
  ]);

  const studentNameById = new Map(
    studentRows.map((s) => [
      s.id,
      `${s.givenName} ${s.familyName}`.trim(),
    ]),
  );
  const actorNameById = new Map(
    actorRows.map((u) => [u.id, `${u.givenName} ${u.familyName}`.trim()]),
  );

  const enriched: FeedItem[] = items.map((raw) => {
    const studentDisplay = raw.studentId
      ? (studentNameById.get(raw.studentId) ?? null)
      : null;
    if (raw.kind === "audit_event") {
      const actorDisplay = raw.actorPersonId
        ? (actorNameById.get(raw.actorPersonId) ?? null)
        : null;
      return {
        kind: "audit_event",
        id: `audit:${raw.resourceKind}:${raw.resourceId}:${raw.at.getTime()}:${raw.action}`,
        at: raw.at,
        action: raw.action,
        resourceKind: raw.resourceKind,
        resourceId: raw.resourceId,
        actorPersonId: raw.actorPersonId,
        actorDisplay,
        studentId: raw.studentId,
        studentDisplay,
        href: hrefForAuditEvent(raw.resourceKind, raw.resourceId),
      };
    }
    return {
      kind: "system_message",
      id: `msg:${raw.messageId}`,
      at: raw.at,
      threadId: raw.threadId,
      body: raw.body,
      relatedEvent: { payload: { kind: raw.systemKind } },
      studentId: raw.studentId,
      studentDisplay,
      href: `/admin/messages/${raw.threadId}`,
    };
  });

  const buckets = bucketByTime(enriched);
  const counts: Record<Bucket, number> = {
    today: buckets.today.length,
    this_week: buckets.this_week.length,
    earlier: buckets.earlier.length,
    watch: buckets.watch.length,
  };

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Administrator · Activity"
        title="Activity across the district."
        description="Audit events and system messages from every student record an administrator can see. One stream, time-bucketed; click through to the surface that owns each event."
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <DigestStrip counts={counts} />

        {enriched.length === 0 ? (
          <div className="mt-8">
            <EmptyRow label="No activity recorded across the district yet today." />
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

// ── DigestStrip — 4-cell count strip at the top ────────────────────────
//
// Visually identical to the CM feed's strip — same accent on "Today",
// same muted-warn on a non-zero "Watch" count. Keeping the chrome in
// lockstep means an admin can scan a CM's view and their own view with
// the same eye motion.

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
          sub="District activity since midnight."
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
            key={item.id}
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

// ── FeedRow — one event ────────────────────────────────────────────────

function FeedRow({ item, accent }: { item: FeedItem; accent?: boolean }) {
  const { Icon, title } = describeFeedItem(item);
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
          {item.studentDisplay ? (
            <p
              className="mt-0.5 text-sm leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              {item.studentDisplay}
            </p>
          ) : null}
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
            {item.kind === "audit_event" && item.actorDisplay ? (
              <>
                <span>·</span>
                <span>{item.actorDisplay}</span>
              </>
            ) : null}
            {item.kind === "system_message" ? (
              <>
                <span>·</span>
                <span>System</span>
              </>
            ) : null}
          </div>
        </div>
        {item.href ? (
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

  if (!item.href) {
    return body;
  }
  return (
    <Link href={item.href} className="block transition-colors hover:bg-[#fafaff]">
      {body}
    </Link>
  );
}

// ── Describing one row ─────────────────────────────────────────────────
//
// Map a FeedItem to (icon, title). Staff voice: acronyms allowed,
// concise. System-message bodies re-render via
// renderSystemBodyForAudience in staff voice so the persisted body
// never leaks family-voice phrasing into the district cockpit.

function describeFeedItem(item: FeedItem): {
  Icon: LucideIcon;
  title: string;
} {
  if (item.kind === "system_message") {
    const body = renderSystemBodyForAudience(
      item.relatedEvent,
      item.body,
      "staff",
    );
    return { Icon: Mail, title: body };
  }
  return describeAuditAction(item.action);
}

// Map an audit action verb onto a staff-voice sentence + icon. The
// action vocabulary follows the dotted convention used everywhere else
// (`pwn.delivered`, `ard.consensus`, …). Unknown actions fall back to
// a dotted pretty-print so the row still reads.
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

// Map an audit row's resourceKind/resourceId onto an admin-reachable
// detail href. Returns null when no admin surface owns the resource —
// the row still renders, just without a click-through (matches the CM
// pattern in /case-manager/feed). As new admin detail surfaces ship,
// add the mapping here in one place.
function hrefForAuditEvent(
  resourceKind: string,
  resourceId: string,
): string | null {
  switch (resourceKind) {
    case "evidence":
      // Evidence rows in the audit log mostly cover pwn.* and
      // evaluation.* actions today. The admin PWN detail surface
      // (/admin/pwns/[id]) accepts the evidence id directly.
      return `/admin/pwns/${resourceId}`;
    case "communication_thread":
      return `/admin/messages/${resourceId}`;
    default:
      return null;
  }
}

// ── Time bucketing ─────────────────────────────────────────────────────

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
