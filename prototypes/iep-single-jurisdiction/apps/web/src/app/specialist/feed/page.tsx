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
import { getServices } from "../../../lib/composition";
import {
  formatRelative,
  renderSystemBodyForAudience,
} from "../../../lib/messaging-helpers";
import { getCurrentPersona, requirePersonaKind } from "../../../lib/persona";
import { specialistNav as nav } from "../../../lib/specialist-nav";

// Specialist Activity feed — staff-voice mirror of /case-manager/feed
// (cycle 78), scoped to the students an evaluator/specialist serves via
// the rights-graph. One stream of audit events + system messages
// time-bucketed (Today / This week / Earlier / Watch) so an evaluator
// can scan what moved on their caseload this morning vs. what's been
// sitting.
//
// Live-wired to services.feed.listForPersona. The service itself
// derives visibility from the rights graph, so a specialist sees only
// activity on students they hold an active role on (plus full
// visibility for administrators, who can also reach this surface).
//
// Voice register: staff. Acronyms OK; system-message bodies render via
// renderSystemBodyForAudience(_, _, "staff") so PWN / ARD / REED read
// the way an evaluator expects them on the cockpit.

// ── Page-local row shape ──────────────────────────────────────────────
//
// The live `FeedItem` from @iep/services returns the raw, gated rows
// (audit + system_message). This surface enriches each row with:
//   - studentDisplay (resolved via services.students.listStudentsById)
//   - actorDisplay   (resolved via services.directory.listUsersById)
//   - href           (computed from action/resourceKind/resourceId)
// so the row reads as prose with a click-through, not a UUID dump.

type FeedRowKind = "audit_event" | "system_message";

interface BaseRow {
  kind: FeedRowKind;
  id: string;
  at: Date;
  studentId: string | null;
  studentDisplay: string | null;
  href: string | null;
}

interface AuditRow extends BaseRow {
  kind: "audit_event";
  action: string;
  resourceKind: string;
  resourceId: string;
  actorPersonId: string | null;
  actorDisplay: string | null;
}

interface SystemMessageRow extends BaseRow {
  kind: "system_message";
  threadId: string;
  body: string;
  systemKind: string;
  href: string;
}

type Row = AuditRow | SystemMessageRow;

// Bucketing thresholds. "Today" = since midnight local; "this week" =
// last 7 days excluding today; "earlier" = last 30 days excluding this
// week; "watch" = beyond 30 days, kept on the strip as a calm count so
// the cockpit can confirm nothing is rotting in the deep tail.
const BUCKETS = ["today", "this_week", "earlier", "watch"] as const;
type Bucket = (typeof BUCKETS)[number];

const BUCKET_COPY: Record<Bucket, { label: string; sub: string }> = {
  today: {
    label: "Today",
    sub: "Activity since midnight on students you serve.",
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

export default async function SpecialistFeedPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["specialist", "case_manager", "administrator"]);

  const services = await getServices();

  // Live wiring. The service itself gates by rights — a specialist only
  // gets rows on students whose graph scope they're in; admins get the
  // full stream. The page-local enrichment below resolves UUIDs into
  // display names + click-through hrefs.
  const items = await services.feed.listForPersona(services.db, persona, {
    limit: 50,
  });

  // Resolve student display names in one round-trip.
  const studentIds = Array.from(
    new Set(items.map((i) => i.studentId).filter((id): id is string => !!id)),
  );
  const students = studentIds.length
    ? await services.students.listStudentsById(services.db, studentIds)
    : [];
  const studentDisplayById = new Map(
    students.map((s) => [s.id, `${s.givenName} ${s.familyName}`]),
  );

  // Resolve actor display names for audit events that have one. System
  // messages don't carry an actor — the auto-post is the system.
  const actorIds = Array.from(
    new Set(
      items
        .filter((i): i is typeof i & { kind: "audit_event" } => i.kind === "audit_event")
        .map((i) => i.actorPersonId)
        .filter((id): id is string => !!id),
    ),
  );
  const actorDisplayById = actorIds.length
    ? new Map(
        (await services.directory.listUsersById(services.db, actorIds)).map(
          (u) => [u.id, `${u.givenName} ${u.familyName}`],
        ),
      )
    : new Map<string, string>();

  const rows: Row[] = items.map((item) => {
    const studentDisplay = item.studentId
      ? studentDisplayById.get(item.studentId) ?? null
      : null;
    if (item.kind === "audit_event") {
      return {
        kind: "audit_event",
        id: `audit-${item.action}-${item.resourceId}-${item.at.getTime()}`,
        at: item.at,
        action: item.action,
        resourceKind: item.resourceKind,
        resourceId: item.resourceId,
        actorPersonId: item.actorPersonId,
        actorDisplay: item.actorPersonId
          ? actorDisplayById.get(item.actorPersonId) ?? null
          : null,
        studentId: item.studentId,
        studentDisplay,
        href: hrefForAuditEvent(item.action, item.resourceKind, item.resourceId),
      } satisfies AuditRow;
    }
    return {
      kind: "system_message",
      id: `sys-${item.messageId}`,
      at: item.at,
      threadId: item.threadId,
      body: item.body,
      systemKind: item.systemKind,
      studentId: item.studentId,
      studentDisplay,
      href: `/specialist/messages/${item.threadId}`,
    } satisfies SystemMessageRow;
  });

  const buckets = bucketByTime(rows);
  const counts: Record<Bucket, number> = {
    today: buckets.today.length,
    this_week: buckets.this_week.length,
    earlier: buckets.earlier.length,
    watch: buckets.watch.length,
  };

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Specialist · Activity"
        title="Activity on students you serve"
        description="Audit events and system messages across your caseload. One stream, time-bucketed; click through to the surface that owns each event."
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <DigestStrip counts={counts} />

        {rows.length === 0 ? (
          <div className="mt-8">
            <EmptyRow label="No activity on students you serve yet today." />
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
// Visually mirrors /case-manager/feed's DigestStrip (4 cells, accent on
// "Today"). Intent palette is restrained: "today" lights up in
// shell-accent (the indigo); the rest stay neutral so the cockpit
// doesn't scream when a quiet morning has zero overdue work. A non-zero
// "Watch" count gets a muted-warn treatment because old activity that
// hasn't been triaged is the kind of thing that quietly rots.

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
  items: Row[];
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
            <FeedRowView item={item} accent={accent} />
          </li>
        ))}
      </ol>
    </section>
  );
}

// ── FeedRow — one event ────────────────────────────────────────────────
//
// Icon + title + student subject + relative time. The row is a Link
// when the item has an href (system messages always do; audit events
// have one when the resourceKind maps to a specialist-reachable
// surface). When no href is available the row renders as a quiet,
// non-interactive div so the information is still visible — a future
// cycle wires the missing surfaces.

function FeedRowView({ item, accent }: { item: Row; accent?: boolean }) {
  const { Icon, title } = describeRow(item);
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
    <Link
      href={item.href}
      className="block transition-colors hover:bg-[#fafaff]"
    >
      {body}
    </Link>
  );
}

// ── Describing one row ─────────────────────────────────────────────────
//
// Audit events get a short "what happened" sentence — "PWN delivered",
// "Consent received for evaluation", "Goal updated". System messages
// re-render their body via renderSystemBodyForAudience in staff voice
// so the persisted body never leaks family-voice phrasing into the
// cockpit.

function describeRow(item: Row): {
  Icon: LucideIcon;
  title: string;
} {
  if (item.kind === "system_message") {
    // Reconstruct a minimal relatedEvent envelope from the systemKind +
    // body so the renderer can pick the right voice. The live service
    // collapses `relatedEvent.payload` down to `systemKind` for
    // transport efficiency — on shapes the renderer doesn't recognize,
    // it falls back to the persisted body, which is acceptable here.
    const synthetic = { payload: { kind: item.systemKind } };
    const body = renderSystemBodyForAudience(synthetic, item.body, "staff");
    return { Icon: Mail, title: body };
  }
  return describeAuditAction(item.action);
}

// Map an audit action verb onto a staff-voice sentence + icon. The
// action vocabulary follows the dotted convention used everywhere else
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

// Fallback presentation for actions not in the explicit map above.
// Keeps the row readable even when a new action verb lights up before
// this switch grows a case.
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
// Route the row to the specialist-reachable surface that displays the
// affected resource. When no specialist surface exists yet, return null
// so the row renders without a link — the row still reads as a useful
// "this happened" signal.
function hrefForAuditEvent(
  action: string,
  resourceKind: string,
  resourceId: string,
): string | null {
  if (action.startsWith("evaluation.") || resourceKind === "evaluation") {
    return `/specialist/evaluations/${resourceId}`;
  }
  // Specialist surfaces don't yet own per-resource detail pages for
  // PWNs, consents, meetings, goals, or supports — the activity row
  // still renders, just without a click-through. A future cycle wires
  // these as those surfaces lift onto the specialist shell.
  return null;
}

// ── Time bucketing ─────────────────────────────────────────────────────
//
// Identical thresholds to /case-manager/feed so a specialist building a
// mental model across the two surfaces sees the same "today / this
// week / older" framing. The fourth "watch" bucket extends past 30
// days for the Feed since audit events accumulate further back than a
// typical messaging thread does.

function bucketByTime(items: readonly Row[]): Record<Bucket, Row[]> {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const thirtyDaysAgo = new Date(startOfToday);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const today: Row[] = [];
  const thisWeek: Row[] = [];
  const earlier: Row[] = [];
  const watch: Row[] = [];
  for (const item of items) {
    if (item.at >= startOfToday) today.push(item);
    else if (item.at >= sevenDaysAgo) thisWeek.push(item);
    else if (item.at >= thirtyDaysAgo) earlier.push(item);
    else watch.push(item);
  }
  return { today, this_week: thisWeek, earlier, watch };
}
