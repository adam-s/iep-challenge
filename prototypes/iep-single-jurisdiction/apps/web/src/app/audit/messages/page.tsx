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
import { auditorNav } from "../../../lib/auditor-nav";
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

// Auditor messaging inbox — read-only across every thread on the
// district, not filtered to the auditor's audience-resolution rows. The
// auditor's lawful basis is the FERPA §99.32 audit-purpose carve-out;
// the helper used here (`services.messages.listAllThreads`) bypasses
// the audience projection that the case-manager + parent inboxes lean
// on, then enriches each row with the most-recent message via the
// existing `listMessagesInThread` query. No write paths.
//
// Every read from this surface is itself a disclosure event under
// OBL-015 — the DisclosureCard on the detail page carries the verbatim
// §99.32 text; this surface's eyebrow + description carry the
// plain-language version.

const nav = auditorNav;

interface ThreadInboxProjection {
  threadId: string;
  studentId: string | null;
  studentName: string;
  audience: ThreadAudience;
  kindLabel: string;
  creatorName: string;
  preview: string;
  lastActivityAt: Date;
  lastActivityAbsolute: string;
}

export default async function AuditMessagesPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["auditor", "administrator"]);

  const services = await getServices();

  // FERPA §99.32 disclosure-log write. Fires before any data fetch so
  // a write failure is the surface's failure: the auditor cannot read
  // the inbox without leaving a row in the disclosure log. The chrome
  // below (AccessDisclosure + the description on the PageHeader) claims
  // each auditor read writes a disclosure row; the write order is the
  // load-bearing invariant. The catch/rethrow ensures the audit row is
  // the source of truth; without it, a silent failure would leak the
  // inbox without recording the access.
  //
  // resourceKind is `person` with the actor as the resource — the inbox
  // listing is a meta-event about the auditor's session, not a read on
  // any single communication_thread. Per-thread disclosure rows are
  // written by the [threadId] surface as the auditor clicks in.
  try {
    await services.audit.emit(services.db, {
      actorPersonId: persona.personId,
      action: "audit.messaging_inbox_viewed",
      resourceKind: "person",
      resourceId: persona.personId,
    });
  } catch (err) {
    // Rethrow so Next.js surfaces a 500 instead of silently rendering
    // the inbox without a disclosure-log row. The chrome asserts every
    // auditor read writes one row; if that write fails, the surface's
    // claim becomes false — abort the render.
    throw err;
  }

  // listAllThreads bypasses the audience-resolution join — the auditor
  // sees every thread regardless of membership. Cap at 200 for the
  // first page; pagination is a follow-up cycle.
  const rawThreads = await services.messages.listAllThreads(services.db, {
    limit: 200,
  });

  // Per-thread last-message fan-out. N+1, but the audit inbox is
  // bounded and the (thread_id, created_at DESC) index makes each read
  // cheap. The CM-side `listForPersona` accepts the same N+1 for the
  // same reason.
  const lastMessages = await Promise.all(
    rawThreads.map((t) =>
      services.messages
        .listMessagesInThread(services.db, t.id, { limit: 1 })
        .then((rows) => rows[0] ?? null),
    ),
  );

  // Resolve student display names for the threads that carry one.
  const studentIds = Array.from(
    new Set(
      rawThreads
        .map((t) => t.studentId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const students = studentIds.length
    ? await services.students.listStudentsById(services.db, studentIds)
    : [];
  const studentDisplayById = new Map(
    students.map((s) => [s.id, `${s.givenName} ${s.familyName}`]),
  );

  // Creator display per thread — the auditor wants to see who spawned
  // the thread even when no human message has landed yet (system-
  // originated threads have a null sender but a non-null creator).
  const creatorIds = Array.from(
    new Set(
      rawThreads
        .map((t) => t.createdByPersonId)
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

  // Project to the row shape the FeedRow primitive consumes.
  const projections: ThreadInboxProjection[] = rawThreads.map((t, i) => {
    const studentName = t.studentId
      ? studentDisplayById.get(t.studentId) ?? "Unknown student"
      : "District";
    const creatorName = t.createdByPersonId
      ? creatorById.get(t.createdByPersonId) ??
        senderFallback("staff", "human")
      : senderFallback("staff", "system");
    const last = lastMessages[i];
    const lastActivityAt = last?.createdAt ?? t.createdAt;
    return {
      threadId: t.id,
      studentId: t.studentId,
      studentName,
      audience: audienceForThreadKind(t.threadKind),
      kindLabel: threadKindLabel(t.threadKind, "staff"),
      creatorName,
      preview: previewForLastMessage(last, "staff", PREVIEW_MAX),
      lastActivityAt,
      lastActivityAbsolute: formatRelative(lastActivityAt),
    };
  });

  // Sort by lastActivityAt DESC, then bucket by time so the auditor
  // can scan today / week / older the way the CM inbox does.
  projections.sort(
    (a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime(),
  );
  const buckets = bucketByTime(projections);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Audit · Messages"
        title="Every thread on the district."
        description={`${projections.length} thread${projections.length === 1 ? "" : "s"}, ordered by last activity. Read-only.`}
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <AccessDisclosure />
        {projections.length === 0 ? (
          <EmptyRow label="No messaging threads on the district yet." />
        ) : (
          <div className="mt-6 space-y-8">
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
                          href={`/audit/messages/${row.threadId}`}
                          className="block hover:bg-[#fafaff]"
                        >
                          <FeedRow
                            row={projectToFeedRow(row)}
                            kindChip={
                              row.kindLabel ? (
                                <KindChip>{row.kindLabel}</KindChip>
                              ) : null
                            }
                            subtitleLine={`Created by ${row.creatorName}`}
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

// Plain-language hint that the auditor's own read is FERPA disclosure-
// logged. Sits above the inbox bucket list so the auditor can't miss
// the framing — every click here is itself a recordable event.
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
      Opening a thread here records a disclosure row under FERPA §99.32.
      Auditor reads are a lawful basis under the audit-purpose carve-out;
      the log captures who reviewed which transcript, and when.
    </div>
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

// ── Row projection ───────────────────────────────────────────────────

// Audit-side projection. The auditor isn't a recipient — there's no
// "counterparty" to name. We surface the creator on the subtitle line
// instead, leaving the FeedRow's `authorDisplay` to read as the row's
// subject so the inbox stays scannable. Unread counts are zero — the
// auditor's read-receipts are tracked by the disclosure log, not by
// the per-message read-receipt table the CM uses.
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
    subject: row.studentName,
    preview: row.preview,
    authorDisplay: row.creatorName,
    authorRoleShort: "Thread",
    audience: row.audience,
    lastActivityAbsolute: row.lastActivityAbsolute,
    unreadCount: 0,
    verb: "Open thread",
    justification: `Audit review of the ${row.kindLabel.toLowerCase()} thread for ${row.studentName}.`,
  };
}

// Match the CM inbox's preview cap — the auditor reads staff-voice
// previews the same way a CM does, and 140 packs a one-line system
// auto-post body without truncation.
const PREVIEW_MAX = 140;
