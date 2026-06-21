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
import { adminNav } from "../../../lib/admin-nav";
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

// Administrator messaging inbox — district lens. Mirrors the CM inbox
// shape (apps/web/src/app/case-manager/messages/page.tsx) but uses the
// admin nav, admin-voice eyebrow, and an admin-relevant empty state.
//
// The rights graph decides what an admin can see: typically
// district_announcement threads they author, plus plan_team threads
// where the admin has a CASE_MANAGES_OVERSIGHT edge. The
// services.messages.listForPersona query is persona-agnostic — it reads
// the materialized audience projection and returns whatever the rights
// graph grants this person. We don't filter here.
//
// Read-only this cycle. No composer.

const nav = adminNav;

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

export default async function AdminMessagesPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();

  // Load the rights graph once; resolveCounterparty needs it per row,
  // and re-loading per call would multiply the round-trip cost.
  const edges = await services.rights.loadActiveEdges(services.db);

  // Inbox list. One row per thread the persona is in the audience of,
  // with the most-recent visible message + per-thread unread count
  // folded in. The query is persona-agnostic — the audience resolution
  // upstream already restricted the set to what this admin can read.
  const rawThreads = await services.messages.listForPersona(
    services.db,
    persona.personId,
    { limit: 100 },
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

  // Author display: thread.createdByPersonId. For a district announcement
  // authored by this admin, the creator is the admin themselves; for an
  // oversight plan_team thread, the creator is whoever opened it. The
  // counterparty helper handles the typical cases; this fallback covers
  // the rest.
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

  // Counterparty per thread from the rights graph — same edges array
  // re-used so the helper isn't re-loading the graph per row.
  const counterparties = await Promise.all(
    rawThreads.map((r) =>
      services.messages.resolveCounterparty(services.db, {
        thread: r.thread,
        viewerPersonId: persona.personId,
        edges,
      }),
    ),
  );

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

  projections.sort(
    (a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime(),
  );
  const buckets = bucketByTime(projections);
  const totalUnread = projections.reduce((n, p) => n + p.unreadCount, 0);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Administrator · Messages"
        title="Inbox"
        description={`${totalUnread} unread`}
        actions={
          <Link
            href="/admin/messages/new"
            className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            New announcement
          </Link>
        }
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        {projections.length === 0 ? (
          <EmptyRow label="No messages yet. You'll see district announcements and any oversight threads you have access to here." />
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
                          href={`/admin/messages/${row.threadId}`}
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

// District-wide rows fall back to studentName="District" upstream, and
// the counterpartyName also resolves to "District" — so the row reads
// "District · District" if both pass through. Suppress the student
// displayName on those rows so FeedRow renders just the counterparty
// after a leading `·`, matching the CM-side handling.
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

// Matches the CM inbox's widened preview cap — staff-voice previews
// tend to pack more domain detail than the family-side 120-char floor.
const PREVIEW_MAX = 140;
