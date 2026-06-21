import { DisclosureCard } from "@iep/ui";
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageRow } from "../../../../components/messaging/MessageRow";
import { EmptyMessages } from "../../../../components/messaging/EmptyMessages";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { adminNav } from "../../../../lib/admin-nav";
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
import { sendAdminMessageAction } from "./send-action";

// Administrator messaging thread detail — district lens.
//
// Mirrors the CM thread-detail shape but:
//   - uses the admin nav + admin-voice eyebrow
//   - DisclosureCard cites OBL-015 (FERPA §99.32 disclosure trail) —
//     admin has the broadest read access of any staff persona, so the
//     surface that documents that floor is the right place to anchor
//     the FERPA audit-trail invariant
//   - composer is REPLY-ONLY (sticky-bottom, admin voice). Authoring
//     a NEW district_announcement is a separate workflow because it
//     needs an audience-selector picker — that surface lives at a
//     dedicated /admin/messages/new route and is deferred to a future
//     cycle. Do not bolt audience-selection onto this reply composer.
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
//   - sendAdminMessageAction → messageSentMutation (audience-gated)

const nav = adminNav;

interface PageProps {
  params: Promise<{ threadId: string }>;
  searchParams?: Promise<{ sent?: string; error?: string }>;
}

export default async function AdminThreadDetailPage({
  params,
  searchParams,
}: PageProps) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const { threadId } = await params;
  const sp = (await searchParams) ?? {};
  const composerError = typeof sp.error === "string" ? sp.error : null;
  const composerSent = sp.sent === "1";
  const services = await getServices();

  // Audience-gated thread fetch. Returns null if the persona is not in
  // the materialized audience projection — fold both "not found" and
  // "not authorized" into one 404 so the surface never confirms a
  // thread the administrator can't see.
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
  // header), plus sender display for every human message.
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
        eyebrow="Administrator · Messages"
        title={title}
        description={`${messages.length} message${messages.length === 1 ? "" : "s"} in this thread.`}
      />
      <div
        className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <Link
          href="/admin/messages"
          className="inline-flex items-center gap-1 text-sm"
          style={{ color: "var(--shell-accent)" }}
        >
          <ArrowLeftIcon className="size-3" aria-hidden />
          Back to inbox
        </Link>
        <div className="mt-5">
          <DisclosureCard
            headline="Why an administrator can read this thread"
            summary={
              <p>
                Administrators hold the broadest read access in the
                district. Every access to an education record by a party
                other than a school official with legitimate educational
                interest is recorded under FERPA §99.32 — the audit
                substrate behind this view writes one row per consequential
                disclosure so a family can later inspect who saw what, and
                when. The thread itself is shown because the rights graph
                grants this administrator audience access; the disclosure
                trail makes that access visible to the family.
              </p>
            }
            citation={{
              ref: "34 CFR §99.32 / OBL-015",
              text: "Each educational agency or institution shall maintain a record of each request for access to and each disclosure of personally identifiable information from the education records of each student, as well as the names of State and local educational authorities and Federal officials and agencies listed in §99.31(a)(3) that may make further disclosures of personally identifiable information from the student's education records without consent under §99.33(b). The educational agency or institution shall maintain the record with the education records of the student as long as the records are maintained. For each request or disclosure the record must include— (1) The parties who have requested or received personally identifiable information from the education records; and (2) The legitimate interests the parties had in requesting or obtaining the information.",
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
                // admin surface wants the concise staff line.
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
        <AdminComposer
          threadId={threadId}
          audienceDescriptor={title}
          sent={composerSent}
          error={composerError}
        />
      </div>
    </AppShell>
  );
}

// Admin-voice REPLY composer. Plain HTML form posting to the admin
// send action; matches the CM composer shape so the audit ledger reads
// symmetrically (one `message.sent` verb, one communication_thread
// aggregate). Sticky on wider screens so the admin can scroll the
// transcript without losing their draft space.
//
// REPLY ONLY — see the file header for why authoring a new
// district_announcement is a separate surface.
//
// Sanctioned acronyms (PWN, IEP, ARD, FERPA) ride free here per the
// staff-side voice register — DisclosureCard above carries the
// verbatim FERPA §99.32 text for the OBL-015 floor.
function AdminComposer({
  threadId,
  audienceDescriptor,
  sent,
  error,
}: {
  threadId: string;
  audienceDescriptor: string;
  sent: boolean;
  error: string | null;
}) {
  return (
    <section
      className="mt-6 md:sticky md:bottom-3"
      data-shows="thread-composer"
    >
      <form
        action={sendAdminMessageAction}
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
            Reply
          </div>
          <div
            className="font-mono text-[10px] uppercase tracking-[0.12em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {audienceDescriptor}
          </div>
        </div>
        <label htmlFor="admin-composer-body" className="sr-only">
          Reply on behalf of the district
        </label>
        <textarea
          id="admin-composer-body"
          name="body"
          required
          minLength={1}
          maxLength={4000}
          rows={4}
          placeholder="Reply on behalf of the district…"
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
              <span>Max 4,000 characters. The audit log captures every send.</span>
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
            Send
          </button>
        </div>
      </form>
    </section>
  );
}
