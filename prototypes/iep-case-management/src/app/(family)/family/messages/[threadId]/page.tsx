import { notFound } from "next/navigation";
import Link from "next/link";
import { and, asc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  communicationThreads,
  graphEdges,
  messages,
  persons,
  students,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";

export default async function FamilyMessageThreadPage({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) {
  const { threadId } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const db = getDb();
  const now = new Date();

  // Gate: thread's student must be a child of the acting persona.
  const childEdges = await db
    .select({ studentId: graphEdges.objectId })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.subjectId, persona.personId),
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        or(isNull(graphEdges.endAt), gt(graphEdges.endAt, now)),
      ),
    );
  const childIds = childEdges.map((e) => e.studentId);
  if (childIds.length === 0) notFound();

  const [thread] = await db
    .select({
      id: communicationThreads.id,
      subject: communicationThreads.subject,
      topic: communicationThreads.topic,
      studentId: communicationThreads.studentId,
      createdAt: communicationThreads.createdAt,
    })
    .from(communicationThreads)
    .where(
      and(
        eq(communicationThreads.tenantId, tenantId),
        eq(communicationThreads.id, threadId),
        inArray(communicationThreads.studentId, childIds),
      ),
    )
    .limit(1);
  if (!thread) notFound();

  const msgs = await db
    .select({
      id: messages.id,
      senderId: messages.senderPersonId,
      sentAt: messages.sentAt,
      body: messages.body,
      senderName: persons.displayName,
    })
    .from(messages)
    .leftJoin(persons, eq(persons.id, messages.senderPersonId))
    .where(
      and(
        eq(messages.tenantId, tenantId),
        eq(messages.threadId, threadId),
      ),
    )
    .orderBy(asc(messages.sentAt));

  const [child] = await db
    .select({ legalName: students.legalName, preferredName: students.preferredName })
    .from(students)
    .where(eq(students.id, thread.studentId))
    .limit(1);
  const childName = child?.preferredName ?? child?.legalName ?? "your child";

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <Link
          href="/family/messages"
          className="text-label text-status-info-fg hover:underline"
        >
          ← Messages
        </Link>
        <h1 className="text-title font-heading text-fg-default">
          {thread.subject}
        </h1>
        <p className="text-label text-fg-muted">
          About {childName}
          {thread.topic ? ` · ${thread.topic}` : ""}
        </p>
      </header>

      {msgs.length === 0 ? (
        <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-body text-fg-muted">
          No messages in this thread yet.
        </p>
      ) : (
        <ol className="space-y-3">
          {msgs.map((m) => (
            <li
              key={m.id}
              className="rounded-lg border border-border-hairline bg-bg-surface p-4"
            >
              <div className="flex items-baseline gap-3">
                <span className="text-label font-medium text-fg-default">
                  {m.senderName ?? "School"}
                </span>
                <span className="text-micro text-fg-subtle">
                  {m.sentAt.toLocaleString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-body text-fg-default">
                {m.body}
              </p>
            </li>
          ))}
        </ol>
      )}

      <p className="rounded-lg border border-dashed border-border-hairline bg-bg-surface-muted p-4 text-label text-fg-muted">
        Reply in this thread is on the way. For now, please contact your
        child&apos;s case manager directly to respond.
      </p>
    </div>
  );
}
