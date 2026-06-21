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
import { caseManagerNav } from "../../../lib/case-manager-nav";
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

// Case-manager messaging inbox — Phase 2 read-only surface of the
// messaging-spec (temp/messaging-spec.md §4.2). Reads from the rights-
// derived audience projection (`messaging_thread_audience_resolutions`)
// via services.messages.listForPersona. Phase 1 only materializes the
// parent ↔ CM 1:1 thread kind so every row here renders the
// "family_plus_team" audience pill; later phases light up plan-team,
// eval-team, and discipline-review.
//
// No composer in Phase 2 — write paths land alongside the rest of the
// auto-post wiring. The thread-detail surface marks-read on render.

const nav = caseManagerNav;

// One row per thread, projected into the shape the @iep/ui FeedRow
// primitive consumes. The threadKind discriminator chip and the
// counterparty.subtitle line now flow through FeedRow's `kindChip` +
// `subtitleLine` slots (added when /parent/messages wanted the same
// shape — see packages/ui/src/messaging/FeedRow.tsx). Until then this
// surface carried a hand-rolled InboxRow; the slots collapsed it back.

interface ThreadInboxProjection {
  threadId: string;
  studentId: string | null;
  studentName: string;
  audience: ThreadAudience;
  // Short tag used as the threadKind discriminator chip on the row
  // (e.g. "1:1", "Plan team", "Eval team", "District"). Distinct from
  // the longer counterpartyName — the chip lets a CM scan the inbox
  // by thread kind without parsing the counterparty string.
  kindLabel: string;
  // The "talking to" line — for parent_cm_1to1 this is the guardian's
  // display name; for plan_team it's "The plan team"; for district
  // it's "District". Computed by services.messages.resolveCounterparty.
  counterpartyName: string;
  // Optional muted subtitle that pairs with counterpartyName — for
  // parent_cm_1to1 "Guardian"/"Guardians"; for plan_team the role
  // breakdown ("3 guardians · 2 teachers"); for district the audience
  // kinds. Surfaced on the inbox row as FeedRow's `subtitleLine` slot.
  counterpartySubtitle: string | null;
  preview: string;
  lastActivityAt: Date;
  lastActivityAbsolute: string;
  unreadCount: number;
}

export default async function CaseManagerMessagesPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const services = await getServices();

  // Load the rights graph once; resolveCounterparty needs it per row,
  // and re-loading per call would multiply the round-trip cost.
  const edges = await services.rights.loadActiveEdges(services.db);

  // Inbox list. services.messages.listForPersona returns one row per
  // thread the persona is in the audience of, with the most-recent
  // visible message + per-thread unread count folded in — so the row
  // preview can render the actual last-message body (audience-branched
  // to staff voice for system messages) instead of a static
  // thread-kind descriptor.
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

  // Author display: thread.createdByPersonId — the CM is the audience
  // for inbound family messages and vice versa. For Phase 1 we render
  // the creator's display name; later phases will read the last-message
  // sender once messages are joined into the list query.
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
  // per thread from the rights graph. Same edges array per row — the
  // helper is one-pass per call so re-passing is cheap.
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
    // The "talking to" line — parent_cm_1to1 → the guardian's name;
    // plan_team → "The plan team"; district_announcement → "District".
    // Fall back to the thread creator when the helper returns the
    // defensive "The team" for an unhandled kind, so legacy thread
    // rows still show a name.
    const counterpartyName =
      counterparty && counterparty.displayName !== "The team"
        ? counterparty.displayName
        : t.createdByPersonId
          ? creatorById.get(t.createdByPersonId) ??
            senderFallback("staff", "human")
          : senderFallback("staff", "system");
    // The last-activity timestamp is the last-message createdAt when
    // the thread has any messages; an empty thread falls back to the
    // thread's own createdAt so it still buckets sensibly.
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
        eyebrow="Case manager · Messages"
        title="Inbox"
        description={`${totalUnread} unread`}
        actions={
          <Link
            href="/case-manager/messages/new"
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
          <EmptyRow label="No messages yet." />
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
                          href={`/case-manager/messages/${row.threadId}`}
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

// Time-bucket label registry. Visually mirrors @iep/ui BucketHeader
// (hairline rail + uppercase eyebrow + muted subhead) but the keys are
// time-based ("today" / "this_week" / "older") rather than the bucket
// vocabulary in @iep/ui/messaging which is action-needed-shaped.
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
  // Visual chrome aligned with @iep/ui BucketHeader: hairline rail,
  // uppercase eyebrow, muted dash + subhead.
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

// projectToFeedRow — project the CM-scope inbox row into the shape the
// shared @iep/ui FeedRow primitive consumes. The threadKind chip and
// counterparty subtitle ride alongside via FeedRow's `kindChip` +
// `subtitleLine` slots; this projection only owns the row body shape.
//
// District-wide rows fall back to studentName="District" upstream, and
// the counterpartyName also resolves to "District" — so the row reads
// "District · District" if both are passed through. To keep the visual
// quiet on those rows, suppress the student displayName: FeedRow then
// renders just the counterparty after a leading `·`, matching the
// parent-side surface's handling of district notes.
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

// Maximum length of the inbox preview body on the CM inbox. The shared
// helpers default to 120 (the parent floor); the CM surface widens to
// 140 because the staff-voice preview tends to pack more domain detail
// into one line and a 120-cap truncates mid-noun-phrase. Passed
// explicitly through previewForLastMessage so the override is visible
// at the call site instead of buried in a constant somewhere.
const PREVIEW_MAX = 140;

// ── Thread-kind helpers ───────────────────────────────────────────────
//
// kindLabel rendered here flows through messaging-helpers' threadKindLabel
// in staff voice — the chip names the thread shape ("1:1" between a
// guardian and the CM, "Plan team" for the multi-party plan thread,
// "Eval team" for the evaluation thread, "District" for a district-wide
// announcement). Distinct from the AudiencePill (which speaks the
// rights-graph audience set): kind chip = "what kind of conversation",
// audience pill = "who can see this".


