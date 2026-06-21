import { and, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  communicationThreads,
  messages,
  persons,
  students,
  threadParticipants,
} from "@/db/schema";
import type {
  MessagingRow,
  PinnedThread,
  PrivacyTier,
} from "@/lib/feed/types";

// Returns messaging-bucket rows the persona needs to act on. The query takes
// the persona's id directly — phase C will derive `studentIds` from the
// rights graph and gate threads by intersection.
export async function queryActionMessagingRows(opts: {
  tenantId: string;
  personaId: string;
  personaShortName: string; // for @-mention matching
}): Promise<MessagingRow[]> {
  const db = getDb();

  // All threads the persona participates in.
  const subscriptions = await db
    .select({
      threadId: threadParticipants.threadId,
      lastReadAt: threadParticipants.lastReadAt,
    })
    .from(threadParticipants)
    .where(
      and(
        eq(threadParticipants.tenantId, opts.tenantId),
        eq(threadParticipants.personId, opts.personaId),
      ),
    );
  if (subscriptions.length === 0) return [];

  const threadIds = subscriptions.map((s) => s.threadId);
  const lastReadByThread = new Map(
    subscriptions.map((s) => [s.threadId, s.lastReadAt] as const),
  );

  // Pull every thread + its newest message.
  const threadRows = await db
    .select({
      threadId: communicationThreads.id,
      studentId: communicationThreads.studentId,
      studentName: students.displayName,
      parentLang: students.parentNativeLanguage,
      subject: communicationThreads.subject,
      privacyTier: communicationThreads.privacyTier,
      lastActivityAt: communicationThreads.lastActivityAt,
      meetingDate: communicationThreads.meetingDate,
    })
    .from(communicationThreads)
    .innerJoin(students, eq(students.id, communicationThreads.studentId))
    .where(
      and(
        eq(communicationThreads.tenantId, opts.tenantId),
        inArray(communicationThreads.id, threadIds),
      ),
    );

  // For each thread, fetch the most recent message + count unread.
  const out: MessagingRow[] = [];
  for (const t of threadRows) {
    const lastMsgRows = await db
      .select({
        id: messages.id,
        sentAt: messages.sentAt,
        body: messages.body,
        mentions: messages.mentions,
        senderName: persons.displayName,
        senderKind: persons.kind,
      })
      .from(messages)
      .innerJoin(persons, eq(persons.id, messages.senderPersonId))
      .where(eq(messages.threadId, t.threadId))
      .orderBy(desc(messages.sentAt))
      .limit(1);
    const lastMsg = lastMsgRows[0];
    if (!lastMsg) continue;

    const lastRead = lastReadByThread.get(t.threadId) ?? null;
    const unreadCount = lastRead
      ? await db
          .select({ n: sql<number>`count(*)::int` })
          .from(messages)
          .where(and(eq(messages.threadId, t.threadId), gt(messages.sentAt, lastRead)))
          .then((r) => r[0]?.n ?? 0)
      : 1;

    const isMention =
      Array.isArray(lastMsg.mentions) && lastMsg.mentions.includes(opts.personaId);
    const isInbound = lastMsg.senderName !== "" && unreadCount > 0;

    // Bucket selection — first match wins, by priority order.
    let bucket: MessagingRow["bucket"] | null = null;
    let meetingCountdown: number | undefined;
    if (isMention && unreadCount > 0) {
      bucket = "mentioned";
    } else if (t.meetingDate) {
      const dow = (d: Date) => d.getDay();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const m = new Date(t.meetingDate);
      m.setHours(0, 0, 0, 0);
      let days = 0;
      const cursor = new Date(today);
      while (cursor < m) {
        cursor.setDate(cursor.getDate() + 1);
        if (dow(cursor) !== 0 && dow(cursor) !== 6) days++;
      }
      meetingCountdown = days;
      bucket = "ard_prep";
    } else if (isInbound) {
      bucket = "awaiting_reply";
    }

    if (!bucket) continue; // not an action item

    const tier = t.privacyTier as PrivacyTier;
    out.push({
      kind: "messaging",
      threadId: t.threadId,
      bucket,
      student: {
        id: t.studentId,
        displayName: t.studentName,
        parentNativeLanguage: t.parentLang,
      },
      subject: t.subject,
      preview: lastMsg.body,
      authorDisplay: lastMsg.senderName,
      authorRoleShort: shortRole(lastMsg.senderKind),
      audience: tier,
      lastActivityAbsolute: relTime(t.lastActivityAt),
      unreadCount,
      meetingCountdownSchoolDays: meetingCountdown,
      translationPending:
        tier === "family_visible" && t.parentLang !== "en",
      verb: bucket === "ard_prep" ? "Open thread" : "Reply",
      justification: justificationFor(bucket, t.studentName),
    });
  }

  return out;
}

export async function queryPinnedThreads(opts: {
  tenantId: string;
  personaId: string;
  limit?: number;
}): Promise<PinnedThread[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: communicationThreads.id,
      subject: communicationThreads.subject,
      studentId: communicationThreads.studentId,
      studentName: students.displayName,
      parentLang: students.parentNativeLanguage,
      privacyTier: communicationThreads.privacyTier,
      msgCount: sql<number>`(
        SELECT count(*)::int FROM messages WHERE thread_id = ${communicationThreads.id}
      )`,
      pplCount: sql<number>`(
        SELECT count(*)::int FROM thread_participants WHERE thread_id = ${communicationThreads.id}
      )`,
    })
    .from(communicationThreads)
    .innerJoin(students, eq(students.id, communicationThreads.studentId))
    .innerJoin(
      threadParticipants,
      and(
        eq(threadParticipants.threadId, communicationThreads.id),
        eq(threadParticipants.personId, opts.personaId),
      ),
    )
    .where(eq(communicationThreads.tenantId, opts.tenantId))
    .orderBy(desc(communicationThreads.lastActivityAt))
    .limit(opts.limit ?? 5);

  return rows.map((r) => ({
    id: r.id,
    subject: `${r.subject} — ${r.studentName}`,
    student: {
      id: r.studentId,
      displayName: r.studentName,
      parentNativeLanguage: r.parentLang,
    },
    messageCount: r.msgCount ?? 0,
    participantCount: r.pplCount ?? 0,
    audience: r.privacyTier as PrivacyTier,
  }));
}

function shortRole(kind: string): string {
  switch (kind) {
    case "case_manager":
      return "CM";
    case "specialist":
      return "OT";
    case "teacher":
      return "gen-ed";
    case "administrator":
      return "admin";
    case "evaluator":
      return "eval";
    case "guardian":
      return "parent";
    default:
      return "";
  }
}

function justificationFor(bucket: MessagingRow["bucket"], studentName: string): string {
  switch (bucket) {
    case "mentioned":
      return `You're on this thread because you case-manage ${studentName}.`;
    case "awaiting_reply":
      return `You're a participant on this thread.`;
    case "ard_prep":
      return `Thread is ABOUT ${studentName}'s upcoming meeting.`;
  }
}

function relTime(ts: Date): string {
  const diff = Date.now() - new Date(ts).getTime();
  const hr = Math.floor(diff / 3_600_000);
  if (hr < 1) return `${Math.max(1, Math.floor(diff / 60_000))}m`;
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day === 1) return "yesterday";
  return `${day}d`;
}
