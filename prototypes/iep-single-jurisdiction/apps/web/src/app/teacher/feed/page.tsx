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
import type { Services } from "@iep/services";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { getServices } from "../../../lib/composition";
import {
  formatRelative,
  trimPreview,
  verbKindToEyebrow,
} from "../../../lib/messaging-helpers";
import { getCurrentPersona, requirePersonaKind } from "../../../lib/persona";
import { teacherNav as nav } from "../../../lib/teacher-nav";

// Teacher Activity feed — staff-voice mirror of /case-manager/feed
// (cycle 78). One stream of audit events + system messages on the
// teacher's students, time-bucketed (Today / This week / Earlier /
// Watch) so a teacher can scan what moved this morning vs. what's
// been sitting.
//
// Teacher persona context: a teacher is in the audience of `plan_team`
// + discipline-review threads for every student they TEACH → ENROLLED_IN,
// and audit-row visibility falls out of the same edges via the rights
// graph. services.feed.listForPersona handles both gates; this page is
// the projection.
//
// Voice register: staff. Acronyms OK (PWN / ARD / REED ride free), but
// framing leans classroom-side — "Activity on your students" rather
// than "your caseload" — because the surface is reached from /teacher
// not /case-manager.
//
// Live-wired against services.feed.listForPersona (shipped cycle 78).
// The service returns the canonical FeedItem union; this page resolves
// actor + student display names from the directory and student tables
// and routes each row to a teacher-reachable surface.

// ── Wire shape ─────────────────────────────────────────────────────────
//
// Derive the FeedItem element type from the service signature so this
// page stays in lockstep with services.feed.listForPersona — when a
// new field lands on the service union, the projection below stops
// typechecking until it's handled here.

type FeedItem = Awaited<
  ReturnType<Services["feed"]["listForPersona"]>
>[number];

// ── Projection shape ───────────────────────────────────────────────────
//
// The renderable row. Built from a service FeedItem plus a resolved
// actor + student display name and a teacher-facing click-through href.
// Keep the shape local to this page — the service's FeedItem is the
// portable contract; the projection here is presentation-only.

interface FeedRowItem {
  key: string;
  kind: "audit_event" | "system_message";
  at: Date;
  title: string;
  Icon: LucideIcon;
  detail: string | null;
  actorDisplay: string | null;
  studentDisplay: string | null;
  href: string | null;
}

// ── Time bucketing ─────────────────────────────────────────────────────
//
// Same thresholds as /case-manager/feed so a teacher who also wears a
// CM hat on a few students sees the same "today / this week / earlier
// / watch" framing across the two surfaces.

const BUCKETS = ["today", "this_week", "earlier", "watch"] as const;
type Bucket = (typeof BUCKETS)[number];

const BUCKET_COPY: Record<Bucket, { label: string; sub: string }> = {
  today: {
    label: "Today",
    sub: "Activity since midnight on your students.",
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

export default async function TeacherFeedPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["teacher", "case_manager", "administrator"]);

  const services = await getServices();

  // Live load — services.feed.listForPersona returns a sorted-desc,
  // rights-filtered, persona-scoped stream of audit events + system
  // messages capped at 50. The service handles the visibility gate so
  // the page never sees a row it shouldn't.
  const items = await services.feed.listForPersona(
    services.db,
    persona.personId,
    { limit: 50 },
  );

  // Resolve actor + student display names in two batched lookups.
  // The service returns IDs (and the student via the iep-version fold
  // when needed); the directory + student tables are the source of
  // truth for the human-readable names.
  const actorIds = Array.from(
    new Set(
      items
        .flatMap((item) =>
          item.kind === "audit_event" && item.actorPersonId
            ? [item.actorPersonId]
            : [],
        ),
    ),
  );
  const studentIds = Array.from(
    new Set(
      items.flatMap((item) => (item.studentId ? [item.studentId] : [])),
    ),
  );
  const [actors, students] = await Promise.all([
    actorIds.length
      ? services.directory.listUsersById(services.db, actorIds)
      : Promise.resolve([]),
    studentIds.length
      ? services.students.listStudentsById(services.db, studentIds)
      : Promise.resolve([]),
  ]);
  const actorById = new Map(
    actors.map((a) => [a.id, `${a.givenName} ${a.familyName}`]),
  );
  const studentById = new Map(
    students.map((s) => [s.id, `${s.givenName} ${s.familyName}`]),
  );

  // Project each service FeedItem onto the renderable row shape. The
  // projection is a pure function of the service item + the resolved
  // directory/student lookups; rendering reads the projection only.
  const rows: FeedRowItem[] = items.map((item, i) =>
    projectFeedItem(item, i, actorById, studentById),
  );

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
        eyebrow="Teacher · Activity"
        title="Activity on your students"
        description="Audit events and system messages across students in your sections and plans you implement. One stream, time-bucketed; click through to the surface that owns each event."
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <DigestStrip counts={counts} />

        {rows.length === 0 ? (
          <div className="mt-8">
            <EmptyRow label="No activity on your students yet today." />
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
// Visually mirrors /case-manager/feed's strip (4 cells, accent on
// "Today"). A non-zero "Watch" count gets a muted-warn treatment
// because old activity that hasn't been triaged is the kind of thing
// that quietly rots — the cell still reads as calm when the count is
// zero.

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
  items: FeedRowItem[];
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
          <p
            className="mt-0.5 text-sm"
            style={{ color: "var(--shell-muted)" }}
          >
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
            key={item.key}
            style={{
              borderTop:
                i === 0 ? "none" : "1px solid var(--shell-hairline)",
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
//
// Icon + title + student subject + relative time. The row is a Link
// when the projection resolved an href; otherwise it renders as a quiet,
// non-interactive div so the information is still visible — a future
// cycle wires the missing surfaces.

function FeedRow({ item, accent }: { item: FeedRowItem; accent?: boolean }) {
  const at = formatRelative(item.at, {
    includeYesterday: false,
    dayThreshold: 30,
  });
  const Icon = item.Icon;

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
              {item.title}
            </h3>
          </div>
          {item.detail ? (
            <p
              className="mt-0.5 text-sm leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              {item.detail}
            </p>
          ) : null}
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

// ── Projection: service FeedItem → renderable row ──────────────────────
//
// Resolves the service's wire shape into what FeedRow consumes. Kept
// pure so reasoning about a row stays local: (service item, lookups) →
// (row). The icon/title/href logic mirrors /case-manager/feed so the
// two surfaces read the same when a teacher also wears a CM hat.

function projectFeedItem(
  item: FeedItem,
  index: number,
  actorById: ReadonlyMap<string, string>,
  studentById: ReadonlyMap<string, string>,
): FeedRowItem {
  const studentDisplay = item.studentId
    ? studentById.get(item.studentId) ?? null
    : null;

  if (item.kind === "system_message") {
    return {
      key: `sysmsg-${item.messageId}-${index}`,
      kind: "system_message",
      at: item.at,
      title: verbKindToEyebrow(item.systemKind),
      Icon: iconForSystemKind(item.systemKind),
      // Staff-voice surface: the persisted body is already authored for
      // the audience that subscribed to the thread. Trim it to keep the
      // row at single-row height; the click-through opens the full
      // thread when the teacher wants context.
      detail: item.body ? trimPreview(item.body, 140) : null,
      actorDisplay: null,
      studentDisplay,
      href: `/teacher/messages/${item.threadId}`,
    };
  }

  const { Icon, title } = describeAuditAction(item.action);
  return {
    key: `audit-${item.action}-${item.resourceId}-${index}`,
    kind: "audit_event",
    at: item.at,
    title,
    Icon,
    detail: null,
    actorDisplay: item.actorPersonId
      ? actorById.get(item.actorPersonId) ?? null
      : null,
    studentDisplay,
    href: hrefForAuditEvent(item),
  };
}

// ── Audit action → staff-voice (icon + title) ──────────────────────────
//
// Mirrors /case-manager/feed's describeAuditAction. Staff voice:
// acronyms allowed, concise. Unknown actions fall back to a dotted
// pretty-print so the row still reads.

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

// ── Icon mapping for system-message kinds ──────────────────────────────

function iconForSystemKind(kind: string): LucideIcon {
  if (kind.startsWith("pwn_")) return FileCheck;
  if (kind.startsWith("consent_")) return CheckCircle2;
  if (
    kind.startsWith("evaluation_") ||
    kind === "report_finalized" ||
    kind.startsWith("eligibility_")
  )
    return Stethoscope;
  if (kind.startsWith("meeting_") || kind.startsWith("ard_"))
    return CalendarClock;
  if (kind.startsWith("amendment_")) return PenLine;
  if (kind.startsWith("section504_")) return FileCheck;
  if (
    kind.startsWith("discipline_") ||
    kind === "mdr_scheduled" ||
    kind === "manifestation_signed"
  )
    return AlertCircle;
  if (kind === "transfer_notice_sent") return Mail;
  return Mail;
}

// ── Click-through routing for audit events ─────────────────────────────
//
// Route each audit row to the teacher-reachable surface that owns the
// resource. Where no teacher-facing detail surface exists, return null
// so the row renders as a non-interactive div — the row still reads as
// useful "this happened" signal even without a click target.

function hrefForAuditEvent(
  item: Extract<FeedItem, { kind: "audit_event" }>,
): string | null {
  const { action, resourceKind, studentId } = item;
  if (
    (action.startsWith("meeting.") || action.startsWith("ard.")) &&
    resourceKind === "meeting"
  ) {
    return `/teacher/invitations/${item.resourceId}`;
  }
  if (
    action.startsWith("goal.") ||
    action.startsWith("support.") ||
    action.startsWith("iep.") ||
    action.startsWith("amendment.") ||
    action.startsWith("section504.")
  ) {
    return studentId ? `/teacher/students/${studentId}` : null;
  }
  if (resourceKind === "student" && studentId) {
    return `/teacher/students/${studentId}`;
  }
  // PWN, consent, evaluation, discipline rows have no dedicated
  // teacher-facing detail surface today — return null so the row reads
  // as a calm "this happened" line rather than a broken link.
  return null;
}

// ── Time bucketing ─────────────────────────────────────────────────────

function bucketByTime(
  items: readonly FeedRowItem[],
): Record<Bucket, FeedRowItem[]> {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const thirtyDaysAgo = new Date(startOfToday);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const today: FeedRowItem[] = [];
  const thisWeek: FeedRowItem[] = [];
  const earlier: FeedRowItem[] = [];
  const watch: FeedRowItem[] = [];
  for (const item of items) {
    if (item.at >= startOfToday) today.push(item);
    else if (item.at >= sevenDaysAgo) thisWeek.push(item);
    else if (item.at >= thirtyDaysAgo) earlier.push(item);
    else watch.push(item);
  }
  return { today, this_week: thisWeek, earlier, watch };
}
