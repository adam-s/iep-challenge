import {
  FeedRow,
  KindChip,
  type MessagingFeedRow,
  type ThreadAudience,
} from "@iep/ui";
import Link from "next/link";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { getServices } from "../../../lib/composition";
import {
  audienceForThreadKind,
  formatRelative,
  previewForLastMessage,
  senderFallback,
  threadKindLabel,
} from "../../../lib/messaging-helpers";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";
import { teacherNav as nav } from "../../../lib/teacher-nav";

// Teacher messaging inbox — read-only surface alongside the CM and
// parent inboxes. A teacher is in the audience of `plan_team` threads
// (and discipline-review threads) for every student they teach via a
// TEACHES → ENROLLED_IN edge; the materialized
// `messaging_thread_audience_resolutions` projection feeds this list
// through services.messages.listForPersona. The teacher's voice is
// staff (acronyms ride free) but the framing leans classroom-side —
// "Conversations about your students" rather than "Inbox" — because
// the surface is reached from /teacher, not from a case-management
// shell.
//
// No composer in this cycle. Read-first; the teacher composer lands in
// Phase 6 with the auto-post wiring. The thread-detail surface
// marks-read on render so an inbox row's unread count drops as the
// teacher opens it.

// One row per thread, projected into the shape the @iep/ui FeedRow
// primitive consumes. Mirrors the CM inbox projection — the same chip
// + subtitle slots are populated; the only divergence is the framing
// of the empty state and the page eyebrow.

interface ThreadInboxProjection {
  threadId: string;
  studentId: string | null;
  studentName: string;
  audience: ThreadAudience;
  kindLabel: string;
  counterpartyName: string;
  counterpartySubtitle: string | null;
  preview: string;
  lastActivityAt: Date;
  lastActivityAbsolute: string;
  unreadCount: number;
}

export default async function TeacherMessagesPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["teacher", "case_manager", "administrator"]);

  const services = await getServices();

  // Load the rights graph once; resolveCounterparty needs it per row.
  const edges = await services.rights.loadActiveEdges(services.db);

  // Inbox list — one row per thread the persona is in the audience of.
  // Spec'd limit is 50 for the teacher surface (the CM surface widens
  // to 100); a teacher's audience is narrower so 50 holds the typical
  // active set without paging.
  const rawThreads = await services.messages.listForPersona(
    services.db,
    persona.personId,
    { limit: 50 },
  );

  // Resolve student display names for threads with a studentId.
  const studentIds = Array.from(
    new Set(
      rawThreads
        .map((r) => r.thread.studentId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const students = studentIds.length
    ? await services.students.listStudentsById(services.db, studentIds)
    : [];
  const studentDisplayById = new Map(
    students.map((s) => [s.id, `${s.givenName} ${s.familyName}`]),
  );

  // Author display: thread.createdByPersonId — used as the row's
  // counterparty fallback when resolveCounterparty returns the
  // defensive "The team" sentinel.
  const creatorIds = Array.from(
    new Set(
      rawThreads
        .map((r) => r.thread.createdByPersonId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const creatorById = creatorIds.length
    ? new Map(
        (
          await services.directory.listUsersById(services.db, creatorIds)
        ).map((u) => [u.id, `${u.givenName} ${u.familyName}`]),
      )
    : new Map<string, string>();

  // Resolve the counterparty (guardian, plan-team, district) display
  // per thread from the rights graph.
  const counterparties = await Promise.all(
    rawThreads.map((r) =>
      services.messages.resolveCounterparty(services.db, {
        thread: r.thread,
        viewerPersonId: persona.personId,
        edges,
      }),
    ),
  );

  // Project to the inbox row shape.
  const projections: ThreadInboxProjection[] = rawThreads.map((r, i) => {
    const t = r.thread;
    const studentName = t.studentId
      ? studentDisplayById.get(t.studentId) ?? "Unknown student"
      : "District";
    const counterparty = counterparties[i];
    const counterpartyName =
      counterparty && counterparty.displayName !== "The team"
        ? counterparty.displayName
        : t.createdByPersonId
          ? creatorById.get(t.createdByPersonId) ??
            senderFallback("staff", "human")
          : senderFallback("staff", "system");
    const lastActivityAt = r.lastMessage?.createdAt ?? t.createdAt;
    return {
      threadId: t.id,
      studentId: t.studentId,
      studentName,
      audience: audienceForThreadKind(t.threadKind),
      kindLabel: threadKindLabel(t.threadKind, "staff"),
      counterpartyName,
      counterpartySubtitle: counterparty?.subtitle ?? null,
      preview: previewForLastMessage(r.lastMessage, "staff", PREVIEW_MAX),
      lastActivityAt,
      lastActivityAbsolute: formatRelative(lastActivityAt),
      unreadCount: r.unreadCount,
    };
  });

  // Sort by lastActivityAt desc and group by time bucket.
  projections.sort(
    (a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime(),
  );
  const buckets = bucketByTime(projections);
  const totalUnread = projections.reduce((n, p) => n + p.unreadCount, 0);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Teacher · Messages"
        title="Conversations about your students"
        description={`${totalUnread} unread`}
        actions={
          <Link
            href="/teacher/messages/new"
            className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            Start new
          </Link>
        }
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        {projections.length === 0 ? (
          <EmptyRow label="No messages yet. The team will message you here when there's news about a student in your roster." />
        ) : (
          <div className="space-y-8">
            {BUCKET_ORDER.map((bucketKey) => {
              const rows = buckets[bucketKey];
              if (rows.length === 0) return null;
              return (
                <section key={bucketKey}>
                  <TimeBucketHeader
                    heading={TIME_BUCKETS[bucketKey].heading}
                    subhead={TIME_BUCKETS[bucketKey].subhead}
                    count={rows.length}
                  />
                  <ul
                    className="mt-2 overflow-hidden rounded-lg border bg-white"
                    style={{ borderColor: "var(--shell-hairline)" }}
                  >
                    {rows.map((row, i) => (
                      <li
                        key={row.threadId}
                        style={{
                          borderTop:
                            i === 0
                              ? "none"
                              : "1px solid var(--shell-hairline)",
                        }}
                      >
                        <Link
                          href={`/teacher/messages/${row.threadId}`}
                          className="block hover:bg-[#fafaff]"
                        >
                          <FeedRow
                            row={projectToFeedRow(row)}
                            kindChip={
                              row.kindLabel ? (
                                <KindChip>{row.kindLabel}</KindChip>
                              ) : null
                            }
                            subtitleLine={row.counterpartySubtitle ?? null}
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

// ── Bucket primitives ─────────────────────────────────────────────────

const TIME_BUCKETS = {
  today: { heading: "Today", subhead: "Activity since midnight" },
  this_week: {
    heading: "Earlier this week",
    subhead: "In the last seven days",
  },
  older: { heading: "Older", subhead: "Beyond seven days" },
} as const;

type TimeBucket = keyof typeof TIME_BUCKETS;
const BUCKET_ORDER: readonly TimeBucket[] = ["today", "this_week", "older"];

function bucketByTime(
  rows: readonly ThreadInboxProjection[],
): Record<TimeBucket, ThreadInboxProjection[]> {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const today: ThreadInboxProjection[] = [];
  const thisWeek: ThreadInboxProjection[] = [];
  const older: ThreadInboxProjection[] = [];
  for (const row of rows) {
    if (row.lastActivityAt >= startOfToday) {
      today.push(row);
    } else if (row.lastActivityAt >= sevenDaysAgo) {
      thisWeek.push(row);
    } else {
      older.push(row);
    }
  }
  return { today, this_week: thisWeek, older };
}

function TimeBucketHeader({
  heading,
  subhead,
  count,
}: {
  heading: string;
  subhead: string;
  count: number;
}) {
  return (
    <div
      className="flex items-baseline gap-2 border-l-2 pl-3 text-[11px] font-semibold uppercase tracking-wider"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-ink)",
      }}
    >
      <span>{heading}</span>
      <span
        className="font-normal normal-case tracking-normal"
        style={{ color: "var(--shell-muted)" }}
      >
        — {subhead} ({count})
      </span>
    </div>
  );
}

// ── Row primitives ────────────────────────────────────────────────────

function projectToFeedRow(row: ThreadInboxProjection): MessagingFeedRow {
  const displayName = row.studentId ? row.studentName : "";
  return {
    kind: "messaging",
    threadId: row.threadId,
    bucket: "awaiting_reply",
    student: {
      id: row.studentId ?? row.threadId,
      displayName,
    },
    subject: row.counterpartyName,
    preview: row.preview,
    authorDisplay: row.counterpartyName,
    authorRoleShort: "Team",
    audience: row.audience,
    lastActivityAbsolute: row.lastActivityAbsolute,
    unreadCount: row.unreadCount,
    verb: "Open thread",
    justification:
      row.unreadCount > 0
        ? `${row.unreadCount} new from ${row.counterpartyName}.`
        : `Conversation with ${row.counterpartyName}.`,
  };
}

// ── Last-message preview tuning ───────────────────────────────────────

// Teacher inbox matches the CM cap (140) rather than the parent floor
// (120): staff-voice previews pack more domain detail per line and a
// 120-cap truncates mid-noun-phrase on the rows this surface sees.
const PREVIEW_MAX = 140;
