import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  communicationThreads,
  messageThreadReads,
  messages,
  type Message,
} from "../schema/communications";
import { students } from "../schema/student";
import { users } from "../schema/user";

// Family-side messaging reads. Scoped to (a) a set of student ids the
// caller has already resolved as visible to the acting persona, and
// (b) the acting user's own id for the unread join. No tenant scoping;
// no write paths in this iteration — the seed inserts both read +
// unread thread states directly so the demo exercises the visual
// contract for both.

export type ThreadListRow = {
  id: string;
  subject: string;
  topic: string | null;
  studentId: string;
  studentGivenName: string;
  studentFamilyName: string;
  lastMessageAt: Date;
  createdAt: Date;
  unread: boolean;
};

export async function listThreadsForStudents(
  db: Database,
  userId: string,
  studentIds: readonly string[],
): Promise<ThreadListRow[]> {
  if (studentIds.length === 0) return [];
  const rows = await db
    .select({
      id: communicationThreads.id,
      subject: communicationThreads.subject,
      topic: communicationThreads.topic,
      studentId: communicationThreads.studentId,
      studentGivenName: students.givenName,
      studentFamilyName: students.familyName,
      lastMessageAt: communicationThreads.lastMessageAt,
      createdAt: communicationThreads.createdAt,
      lastReadAt: messageThreadReads.lastReadAt,
    })
    .from(communicationThreads)
    .innerJoin(students, eq(students.id, communicationThreads.studentId))
    .leftJoin(
      messageThreadReads,
      and(
        eq(messageThreadReads.threadId, communicationThreads.id),
        eq(messageThreadReads.userId, userId),
      ),
    )
    .where(
      and(
        inArray(communicationThreads.studentId, studentIds as string[]),
        eq(communicationThreads.status, "open"),
      ),
    )
    .orderBy(desc(communicationThreads.lastMessageAt));

  return rows.map((r) => ({
    id: r.id,
    subject: r.subject,
    topic: r.topic,
    studentId: r.studentId,
    studentGivenName: r.studentGivenName,
    studentFamilyName: r.studentFamilyName,
    lastMessageAt: r.lastMessageAt,
    createdAt: r.createdAt,
    unread: r.lastReadAt == null || r.lastReadAt < r.lastMessageAt,
  }));
}

export type ThreadMessage = Pick<
  Message,
  "id" | "threadId" | "senderUserId" | "sentAt" | "body" | "channel"
> & {
  senderGivenName: string | null;
  senderFamilyName: string | null;
};

export type ThreadDetail = {
  id: string;
  subject: string;
  topic: string | null;
  studentId: string;
  studentGivenName: string;
  studentFamilyName: string;
  lastMessageAt: Date;
  createdAt: Date;
  messages: ThreadMessage[];
};

export async function getThreadForStudents(
  db: Database,
  threadId: string,
  studentIds: readonly string[],
): Promise<ThreadDetail | null> {
  if (studentIds.length === 0) return null;
  const [thread] = await db
    .select({
      id: communicationThreads.id,
      subject: communicationThreads.subject,
      topic: communicationThreads.topic,
      studentId: communicationThreads.studentId,
      studentGivenName: students.givenName,
      studentFamilyName: students.familyName,
      lastMessageAt: communicationThreads.lastMessageAt,
      createdAt: communicationThreads.createdAt,
    })
    .from(communicationThreads)
    .innerJoin(students, eq(students.id, communicationThreads.studentId))
    .where(
      and(
        eq(communicationThreads.id, threadId),
        inArray(communicationThreads.studentId, studentIds as string[]),
      ),
    )
    .limit(1);

  if (!thread) return null;

  const messageRows = await db
    .select({
      id: messages.id,
      threadId: messages.threadId,
      senderUserId: messages.senderUserId,
      sentAt: messages.sentAt,
      body: messages.body,
      channel: messages.channel,
      senderGivenName: users.givenName,
      senderFamilyName: users.familyName,
    })
    .from(messages)
    .leftJoin(users, eq(users.id, messages.senderUserId))
    .where(eq(messages.threadId, threadId))
    .orderBy(messages.sentAt);

  return {
    ...thread,
    messages: messageRows,
  };
}

// Idempotent upsert. Stamps a row in messageThreadReads for
// (userId, threadId) with lastReadAt = now(). Used as a server-side
// side effect on pavilion view: opening a thread is the read mark.
// Caller must have already enforced the rights gate on threadId — this
// helper trusts its inputs.
export async function markThreadRead(
  db: Database,
  userId: string,
  threadId: string,
): Promise<void> {
  const now = new Date();
  await db
    .insert(messageThreadReads)
    .values({ threadId, userId, lastReadAt: now })
    .onConflictDoUpdate({
      target: [messageThreadReads.threadId, messageThreadReads.userId],
      set: { lastReadAt: now },
    });
}

export async function countUnreadThreadsForStudents(
  db: Database,
  userId: string,
  studentIds: readonly string[],
): Promise<number> {
  if (studentIds.length === 0) return 0;
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(communicationThreads)
    .leftJoin(
      messageThreadReads,
      and(
        eq(messageThreadReads.threadId, communicationThreads.id),
        eq(messageThreadReads.userId, userId),
      ),
    )
    .where(
      and(
        inArray(communicationThreads.studentId, studentIds as string[]),
        eq(communicationThreads.status, "open"),
        sql`(${messageThreadReads.lastReadAt} IS NULL OR ${messageThreadReads.lastReadAt} < ${communicationThreads.lastMessageAt})`,
      ),
    );
  return row?.count ?? 0;
}
