import Link from "next/link";
import { and, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  communicationThreads,
  graphEdges,
  messages,
  students,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";

export default async function FamilyMessagesPage() {
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const db = getDb();
  const now = new Date();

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
  if (childIds.length === 0) {
    return (
      <div className="space-y-3">
        <h1 className="text-hero font-heading text-fg-default">Messages</h1>
        <p className="text-body text-fg-muted">
          We don&apos;t have any children linked to your account yet.
        </p>
      </div>
    );
  }

  const threads = childIds.length
    ? await db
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
            inArray(communicationThreads.studentId, childIds),
            eq(communicationThreads.status, "open"),
          ),
        )
        .orderBy(desc(communicationThreads.createdAt))
    : [];

  const childRows = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
    })
    .from(students)
    .where(
      and(eq(students.tenantId, tenantId), inArray(students.id, childIds)),
    );
  const childById = new Map(
    childRows.map((c) => [c.id, c.preferredName ?? c.legalName]),
  );

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          Messages
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          Your conversations with the school
        </h1>
        <p className="text-body text-fg-muted">
          Replies to a thread will be supported in the next release. To start
          a new conversation, contact your child&apos;s case manager.
        </p>
      </header>

      {threads.length === 0 ? (
        <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-body text-fg-muted">
          You don&apos;t have any open conversations right now.
        </p>
      ) : (
        <ul className="space-y-3">
          {threads.map((t) => (
            <li key={t.id}>
              <Link
                href={`/family/messages/${t.id}`}
                className="block rounded-lg border border-border-hairline bg-bg-surface p-4 hover:bg-bg-canvas"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-title font-heading text-fg-default">
                    {t.subject}
                  </span>
                  <span className="text-label text-fg-muted">
                    {childById.get(t.studentId) ?? "—"}
                  </span>
                </div>
                {t.topic ? (
                  <p className="mt-1 text-label text-fg-muted">{t.topic}</p>
                ) : null}
                <p className="mt-1 text-micro text-fg-subtle">
                  Started{" "}
                  {t.createdAt.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Suppress unused-import warning by referencing the schema we'll join in the
// thread-detail page once it's wired.
void messages;
