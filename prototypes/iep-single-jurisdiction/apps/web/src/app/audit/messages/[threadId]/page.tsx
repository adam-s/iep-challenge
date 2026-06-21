import { DisclosureCard } from "@iep/ui";
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageRow } from "../../../../components/messaging/MessageRow";
import { EmptyMessages } from "../../../../components/messaging/EmptyMessages";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { auditorNav } from "../../../../lib/auditor-nav";
import { getServices } from "../../../../lib/composition";
import {
  audienceDescriptorForKind,
  formatAbsolute,
  renderSystemBodyForAudience,
  senderFallback,
  titleForThread,
} from "../../../../lib/messaging-helpers";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";

// Auditor thread-detail — read-only chronological transcript of every
// message on the thread, system + human co-mingled. The auditor reaches
// below the audience-resolution projection by way of `findThreadById`
// (every thread, no membership filter); the lawful basis is the FERPA
// §99.32 audit-purpose carve-out (OBL-015), surfaced in the
// DisclosureCard below.
//
// No mark-read here — the auditor's reads are tracked by the disclosure
// log, not by the per-message read receipts the CM/parent surfaces use.
// No composer — auditors never mutate.
//
// FERPA §99.32 disclosure log write fires BEFORE the data fetch (per
// r17 P0). The chrome of this surface claims each auditor read writes
// a disclosure row; the write order is the load-bearing invariant —
// if the audit insert fails, the data fetch must not proceed and the
// surface must not render. The catch/rethrow ensures the audit row is
// the source of truth; without it, a silent failure would leak the
// transcript without recording the access.

const nav = auditorNav;

interface PageProps {
  params: Promise<{ threadId: string }>;
}

export default async function AuditThreadDetailPage({ params }: PageProps) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["auditor", "administrator"]);

  const { threadId } = await params;
  const services = await getServices();

  // FERPA §99.32 disclosure-log write. Fires before the data fetch so
  // a write failure is the surface's failure: the auditor cannot read
  // the transcript without leaving a row in the disclosure log. The
  // rethrow keeps the contract truthful — a swallowed exception would
  // be a silent disclosure-without-record.
  try {
    await services.audit.emit(services.db, {
      actorPersonId: persona.personId,
      action: "audit.messaging_read",
      resourceKind: "communication_thread",
      resourceId: threadId,
    });
  } catch (err) {
    // Rethrow so Next.js surfaces a 500 instead of silently rendering
    // the transcript without a disclosure-log row. The DisclosureCard
    // chrome asserts every auditor read writes one row; if that write
    // fails, the surface's claim becomes false — abort the render.
    throw err;
  }

  // Direct fetch by id — bypasses the audience-resolution join the
  // case-manager + parent surfaces lean on. `findThreadById` is the
  // floor read; 404 if the row truly doesn't exist.
  const thread = await services.messages.findThreadById(
    services.db,
    threadId,
  );
  if (!thread) notFound();

  // Chronological message list — listMessagesInThread is recent-first;
  // reverse for the chronological narrative the auditor wants to read.
  const messagesDesc = await services.messages.listMessagesInThread(
    services.db,
    threadId,
    { limit: 500 },
  );
  const messages = messagesDesc.slice().reverse();

  // Resolve student display + sender display per human message.
  const senderIds = Array.from(
    new Set(
      messages
        .map((m) => m.senderPersonId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const creatorIds = thread.createdByPersonId ? [thread.createdByPersonId] : [];
  const directoryIds = Array.from(new Set([...senderIds, ...creatorIds]));
  const [studentRow, directoryRows] = await Promise.all([
    thread.studentId
      ? services.students
          .listStudentsById(services.db, [thread.studentId])
          .then((rows) => rows[0] ?? null)
      : Promise.resolve(null),
    directoryIds.length
      ? services.directory.listUsersById(services.db, directoryIds)
      : Promise.resolve([]),
  ]);

  const studentName = studentRow
    ? `${studentRow.givenName} ${studentRow.familyName}`
    : "District";
  const senderById = new Map(
    directoryRows.map((u) => [u.id, `${u.givenName} ${u.familyName}`]),
  );
  const creatorName = thread.createdByPersonId
    ? senderById.get(thread.createdByPersonId) ?? senderFallback("staff", "human")
    : senderFallback("staff", "system");

  const audienceDescriptor = audienceDescriptorForKind(thread.threadKind);
  const title = titleForThread(
    thread.threadKind,
    studentName,
    audienceDescriptor,
  );

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Audit · Messages"
        title={title}
        description={`${messages.length} message${messages.length === 1 ? "" : "s"} on this thread. Created by ${creatorName} on ${formatAbsolute(thread.createdAt)}.`}
      />
      <div
        className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <Link
          href="/audit/messages"
          className="inline-flex items-center gap-1 text-sm"
          style={{ color: "var(--shell-accent)" }}
        >
          <ArrowLeftIcon className="size-3" aria-hidden />
          Back to inbox
        </Link>
        <div className="mt-5">
          <DisclosureCard
            headline="Why the auditor can read every thread"
            summary={
              <p>
                Auditor and administrator personas read every conversation
                on the district as part of the FERPA disclosure log. Each
                read here is itself recorded under the audit-purpose
                carve-out at 34 CFR §99.32, so the trail captures both
                what was said in the thread and which auditor reviewed
                the transcript.
              </p>
            }
            citation={{
              ref: "34 CFR §99.32(a)(3) / OBL-015",
              text: "If an educational agency or institution discloses personally identifiable information from an education record with the understanding authorized under §99.33(b), the record of the disclosure required under this section must include— (i) The names of the additional parties to which the receiving party may disclose the information on behalf of the educational agency or institution; and (ii) The legitimate interests under §99.31 which each of the additional parties has in requesting or obtaining the information.",
            }}
          />
        </div>
        <section className="mt-8">
          {messages.length === 0 ? (
            <EmptyMessages />
          ) : (
            <ol
              className="overflow-hidden rounded-lg border bg-white"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              {messages.map((m, i) => {
                const senderName = m.senderPersonId
                  ? senderById.get(m.senderPersonId) ??
                    senderFallback("staff", "human")
                  : null;
                // Staff voice for the audit transcript — the auditor
                // reads the same register as the CM inbox so system
                // messages render as the concise staff line, not the
                // family-voice copy that the parent side would see.
                const body =
                  m.origin === "system"
                    ? renderSystemBodyForAudience(
                        m.relatedEvent,
                        m.body,
                        "staff",
                      )
                    : m.body;
                return (
                  <li
                    key={m.id}
                    className="px-4 py-4"
                    style={{
                      borderTop:
                        i === 0 ? "none" : "1px solid var(--shell-hairline)",
                    }}
                  >
                    <MessageRow
                      origin={m.origin}
                      body={body}
                      senderName={senderName}
                      sentAt={m.createdAt}
                      deletedAt={m.deletedAt}
                      relatedEvent={m.relatedEvent}
                      register="staff"
                    />
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </AppShell>
  );
}
