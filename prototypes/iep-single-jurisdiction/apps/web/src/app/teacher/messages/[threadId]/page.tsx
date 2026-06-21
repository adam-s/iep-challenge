import { DisclosureCard } from "@iep/ui";
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageRow } from "../../../../components/messaging/MessageRow";
import { EmptyMessages } from "../../../../components/messaging/EmptyMessages";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { getServices } from "../../../../lib/composition";
import {
  audienceDescriptorForKind,
  renderSystemBodyForAudience,
  senderFallback,
  titleForThread,
} from "../../../../lib/messaging-helpers";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { teacherNav as nav } from "../../../../lib/teacher-nav";
import { sendTeacherMessageAction } from "./send-action";

// Teacher messaging thread detail — read + reply.
//
// Reads:
//   - one thread row (audience-resolved against the viewer)
//   - chronological message stream (system + human co-mingled)
//   - resolves student display + sender display in two batched lookups
//
// Writes (mark-read on render):
//   - markRead(db, messageIds, personId)
//
// Writes (composer):
//   - sendTeacherMessageAction → messageSentMutation. Audience-gate
//     inside sendHumanMessage is the load-bearing refusal; persona-kind
//     is not the gate. A teacher reassigned off a roster cannot reply
//     to an old plan-team thread they no longer have audience access to.

interface PageProps {
  params: Promise<{ threadId: string }>;
  searchParams?: Promise<{ sent?: string; error?: string }>;
}

export default async function TeacherThreadDetailPage({
  params,
  searchParams,
}: PageProps) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["teacher", "case_manager", "administrator"]);

  const { threadId } = await params;
  const sp = (await searchParams) ?? {};
  const composerError = typeof sp.error === "string" ? sp.error : null;
  const composerSent = sp.sent === "1";
  const services = await getServices();

  // Audience-gated thread fetch. Returns null if the persona is not in
  // the materialized audience projection — fold both "not found" and
  // "not authorized" into one 404 so the surface never confirms a
  // thread the teacher can't see.
  const result = await services.messages.getThreadForPersona(
    services.db,
    threadId,
    persona.personId,
  );
  if (!result) notFound();
  const { thread, messages: messagesDesc } = result;

  // listMessagesInThread is recent-first; reverse for chronological
  // display in the transcript.
  const messages = messagesDesc.slice().reverse();

  // Mark every visible message as read. Idempotent upsert into
  // messaging_message_reads; safe on every render.
  if (messages.length > 0) {
    await services.messages.markRead(
      services.db,
      messages.map((m) => m.id),
      persona.personId,
    );
  }

  // Resolve student display (the thread audience descriptor in the
  // header) plus sender display for every human message.
  const senderIds = Array.from(
    new Set(
      messages
        .map((m) => m.senderPersonId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const [studentRow, senderRows] = await Promise.all([
    thread.studentId
      ? services.students
          .listStudentsById(services.db, [thread.studentId])
          .then((rows) => rows[0] ?? null)
      : Promise.resolve(null),
    senderIds.length
      ? services.directory.listUsersById(services.db, senderIds)
      : Promise.resolve([]),
  ]);

  const studentName = studentRow
    ? `${studentRow.givenName} ${studentRow.familyName}`
    : "District";
  const senderById = new Map(
    senderRows.map((u) => [u.id, `${u.givenName} ${u.familyName}`]),
  );

  const audienceDescriptor = audienceDescriptorForKind(thread.threadKind);
  const title = titleForThread(
    thread.threadKind,
    studentName,
    audienceDescriptor,
  );

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Teacher · Messages"
        title={title}
        description={`${messages.length} message${messages.length === 1 ? "" : "s"} in this thread.`}
      />
      <div
        className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <Link
          href="/teacher/messages"
          className="inline-flex items-center gap-1 text-sm"
          style={{ color: "var(--shell-accent)" }}
        >
          <ArrowLeftIcon className="size-3" aria-hidden />
          Back to inbox
        </Link>
        <div className="mt-5">
          <DisclosureCard
            headline="Why everyone on this thread can see this conversation"
            summary={
              <p>
                The case manager keeps each implementer informed of the
                accommodations, modifications, and supports they are
                responsible for. This thread is part of the
                implementation-notification trail under OBL-044 — once a
                prior-written-notice (PWN) is delivered, the team posts an
                acknowledgement here so the record reflects who saw what,
                and when.
              </p>
            }
            citation={{
              ref: "34 CFR §300.323(d)(1) / OBL-044",
              text: "Each public agency must ensure that— (i) The child's IEP is accessible to each regular education teacher, special education teacher, related services provider, and any other service provider who is responsible for its implementation; and (ii) Each teacher and provider described in paragraph (d)(1)(i) of this section is informed of— (A) His or her specific responsibilities related to implementing the child's IEP; and (B) The specific accommodations, modifications, and supports that must be provided for the child in accordance with the IEP.",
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
                // Re-render system bodies in staff voice from the
                // structured payload. The stored body may have been
                // written for the family thread (no acronyms); the
                // teacher surface wants the concise staff line.
                const body =
                  m.origin === "system"
                    ? renderSystemBodyForAudience(m.relatedEvent, m.body, "staff")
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
        <TeacherComposer
          threadId={thread.id}
          recipientName={studentName}
          sent={composerSent}
          error={composerError}
        />
      </div>
    </AppShell>
  );
}

// Staff-voice composer for the teacher surface. Plain HTML form posting
// to sendTeacherMessageAction; mirrors the CM composer shape so the
// audit ledger reads symmetrically (one `message.sent` verb, one
// communication_thread aggregate). Sticky on wider screens so the
// teacher can scroll the transcript without losing their draft space.
//
// Sanctioned acronyms (PWN, IEP, ARD) ride free here per the staff-side
// voice register — the DisclosureCard above carries the verbatim
// §300.323(d) text for the OBL-044 floor.
function TeacherComposer({
  threadId,
  recipientName,
  sent,
  error,
}: {
  threadId: string;
  recipientName: string;
  sent: boolean;
  error: string | null;
}) {
  return (
    <section
      className="mt-6 md:sticky md:bottom-3"
      data-shows="thread-composer"
    >
      <form
        action={sendTeacherMessageAction}
        className="overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <input type="hidden" name="threadId" value={threadId} />
        <div
          className="flex items-baseline justify-between gap-3 px-4 py-2.5"
          style={{
            background: "#fafaff",
            borderBottom: "1px solid var(--shell-hairline)",
          }}
        >
          <div
            className="text-[10px] font-medium uppercase tracking-[0.16em]"
            style={{ color: "var(--shell-accent)" }}
          >
            Reply to the team
          </div>
          <div
            className="font-mono text-[10px] uppercase tracking-[0.12em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {recipientName}
          </div>
        </div>
        <label htmlFor="teacher-composer-body" className="sr-only">
          Reply to the team
        </label>
        <textarea
          id="teacher-composer-body"
          name="body"
          required
          minLength={1}
          maxLength={4000}
          rows={4}
          placeholder="Write your reply…"
          className="block w-full resize-y border-0 px-4 py-3.5 text-sm leading-relaxed focus:outline-none focus:ring-0"
          style={{
            background: "white",
            color: "var(--shell-ink)",
          }}
        />
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
          style={{
            background: "#fafaff",
            borderTop: "1px solid var(--shell-hairline)",
          }}
        >
          <div
            className="text-[11px] leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {error ? (
              <span style={{ color: "#b91c1c" }}>
                Send failed: {error}
              </span>
            ) : sent ? (
              <span style={{ color: "var(--shell-accent)" }}>
                Reply sent.
              </span>
            ) : (
              <span>
                Plain text only. The audit log captures every send.
              </span>
            )}
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-medium"
            style={{
              background: "var(--shell-accent)",
              color: "white",
            }}
          >
            Send to the team
          </button>
        </div>
      </form>
    </section>
  );
}
