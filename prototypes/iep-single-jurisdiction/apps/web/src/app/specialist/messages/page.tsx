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
import { specialistNav as nav } from "../../../lib/specialist-nav";

// Specialist messaging inbox — read-only surface mirroring the CM inbox
// shape (see /case-manager/messages/page.tsx for the staff-voice
// reference). The specialist persona is in the audience set of
// `plan_team` threads via the rights graph's PROVIDES_SERVICE_TO edge,
// so the materialized audience projection already includes them; this
// page is the persona-reachable surface for those rows.
//
// The data flow is identical to the CM inbox: services.messages.
// listForPersona walks the audience projection bounded to this
// persona's caseload; resolveCounterparty names the other side of each
// thread for the FeedRow body. Voice is staff register (the specialist
// is district-side staff).
//
// No composer this cycle — write paths land alongside the rest of the
// auto-post wiring.

interface ThreadInboxProjection {
  threadId: string;
  studentId: string | null;
  studentName: string;
  audience: ThreadAudience;
  // Short tag used as the threadKind discriminator chip on the row
  // (e.g. "1:1", "Plan team", "Eval team", "District"). Distinct from
  // the longer counterpartyName.
  kindLabel: string;
  // The "talking to" line — for plan_team it's "The plan team"; for
  // evaluation_team it's "Eval team"; for specialist_cm it's the CM's
  // display name. Computed by services.messages.resolveCounterparty.
  counterpartyName: string;
  // Optional muted subtitle that pairs with counterpartyName — for
  // plan_team the role breakdown ("3 guardians · 2 teachers"); for
  // district the audience kinds.
  counterpartySubtitle: string | null;
  preview: string;
  lastActivityAt: Date;
  lastActivityAbsolute: string;
  unreadCount: number;
}

export default async function SpecialistMessagesPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["specialist", "case_manager", "administrator"]);

  const services = await getServices();

  // Load the rights graph once; resolveCounterparty needs it per row,
  // and re-loading per call would multiply the round-trip cost.
  const edges = await services.rights.loadActiveEdges(services.db);

  // Inbox list. services.messages.listForPersona returns one row per
  // thread the persona is in the audience of, with the most-recent
  // visible message + per-thread unread count folded in.
  const rawThreads = await services.messages.listForPersona(
    services.db,
    persona.personId,
    { limit: 100 },
  );

  // Resolve student display names for the threads with a studentId.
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

  // Thread creator display — used as the counterparty fallback when
  // resolveCounterparty hands back the defensive "The team" label.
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

  // Resolve the counterparty (CM, plan-team, eval-team, district) per
  // thread from the rights graph. Same edges array per row — the helper
  // is one-pass per call so re-passing is cheap.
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
        eyebrow="Specialist · Messages"
        title="Inbox"
        description={`${totalUnread} unread`}
        actions={
          <Link
            href="/specialist/messages/new"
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
          <EmptyRow label="No messages yet. You'll see threads about students you provide services for." />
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
                          href={`/specialist/messages/${row.threadId}`}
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

// projectToFeedRow — project the specialist-scope inbox row into the
// shape the shared @iep/ui FeedRow primitive consumes. Mirrors the CM
// surface: the threadKind chip and counterparty subtitle ride alongside
// via FeedRow's `kindChip` + `subtitleLine` slots.
//
// District-wide rows fall back to studentName="District" upstream, and
// the counterpartyName also resolves to "District" — so the row reads
// "District · District" if both are passed through. Suppress the
// student displayName on those rows so FeedRow renders just the
// counterparty after a leading `·`, matching the CM-side handling.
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

// Match the CM inbox's 140-char ceiling — the specialist's preview line
// carries the same staff-voice domain detail; a 120-char cap truncates
// mid-noun-phrase on plan-team rows that name a goal / accommodation.
const PREVIEW_MAX = 140;
