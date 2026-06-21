import {
  type SystemMessageKind,
} from "@iep/domain/messaging";
import {
  AudiencePill,
  DisclosureCard,
} from "@iep/ui";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FamilyShell } from "../../../../components/shell/family-shell";
import { getServices } from "../../../../lib/composition";
import {
  type AnyThreadKind,
  audienceForThreadKind,
  renderSystemBodyForAudience,
  senderFallback,
} from "../../../../lib/messaging-helpers";
import { parentNav } from "../../../../lib/parent-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { sendParentMessageAction } from "./send-action";

// Parent-side messaging thread detail — Phase 2 of the messaging spec
// (temp/messaging-spec.md §7 "First shippable slice"). Read-only this
// cycle: a chronological transcript of one conversation between the
// guardian and the case manager. Composer + reply land in Phase 3.
//
// Family voice throughout. The DisclosureCard at the top names the
// guardian's right-to-be-informed obligation in plain language and
// surfaces the §-citation in the collapsible "show citation" panel
// (Tier-1 leakage: verbatim regulation text lives only inside
// DisclosureCard.citation, per CLAUDE.md). No acronyms in chrome.

const nav = parentNav;

interface RouteParams {
  params: Promise<{ threadId: string }>;
  searchParams?: Promise<{ sent?: string; error?: string }>;
}

// Shape this route consumes from services.messages.getThreadForPersona.
// Agent A is landing that helper in parallel; until it merges this route
// stubs the data load with placeholder constants and projects through
// the same shape so the wire-up is a one-line swap at merge.
//
// TODO: wire to services.messages.getThreadForPersona when Agent A lands.
interface ThreadMessageShape {
  id: string;
  body: string;
  createdAt: Date;
  origin: "human" | "system";
  // Per-message sender display. For origin === "system" this is
  // "The team" (or similar). For origin === "human" this is the
  // batch-resolved name of the message's senderPersonId — plan_team
  // threads have multiple human senders (CM + teachers + specialists +
  // admins), so a single "otherPersonName" attribution would mis-credit
  // every message but one. Falls back to "Someone on the team" when the
  // sender is no longer in the directory (deactivated person).
  senderDisplayName: string;
  relatedEvent: { kind: string } | null;
}

interface ThreadWithMessages {
  id: string;
  threadKind: AnyThreadKind;
  studentId: string | null;
  studentDisplayName: string;
  otherPersonName: string;
  /**
   * Muted subordinate line computed by services.messages.resolveCounterparty
   * — role count on plan_team ("3 guardians · 2 teachers · 1 service
   * provider"), audience-kinds list on district_announcement, role label
   * ("Case manager" / "Guardian") on parent_cm_1to1, null otherwise.
   * Surfaces under the title so the family sees who the conversation
   * actually reaches.
   */
  counterpartySubtitle: string | null;
  messages: ThreadMessageShape[];
}

export default async function ParentMessageThread({
  params,
  searchParams,
}: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const { threadId } = await params;
  const sp = (await searchParams) ?? {};
  const composerError = typeof sp.error === "string" ? sp.error : null;
  const composerSent = sp.sent === "1";
  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);

  const raw = await services.messages.getThreadForPersona(
    services.db,
    threadId,
    persona.personId,
  );
  if (!raw) notFound();

  const studentName = raw.thread.studentId
    ? (
        await services.students.getStudent(services.db, raw.thread.studentId)
      )
    : null;

  const counterparty = await services.messages.resolveCounterparty(
    services.db,
    { thread: raw.thread, viewerPersonId: persona.personId, edges },
  );
  const otherPersonName = counterparty.displayName;
  const counterpartySubtitle = counterparty.subtitle;

  // Batch-resolve human senders. The parent_cm_1to1 thread has exactly
  // one counterparty so a single `otherPersonName` attribution was
  // correct; plan_team threads (cycle 49) mix CMs, teachers, specialists,
  // and admins, so each human message needs its own sender resolved by
  // `senderPersonId`. One round-trip via the directory service builds
  // the lookup map; missing senders (deactivated person) fall back to
  // "Someone on the team" at render time.
  const humanSenderIds = Array.from(
    new Set(
      raw.messages
        .filter((m) => m.origin === "human")
        .map((m) => m.senderPersonId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const senderRows = humanSenderIds.length
    ? await services.directory.listUsersById(services.db, humanSenderIds)
    : [];
  const senderById = new Map(
    senderRows.map((u) => [
      u.id,
      `${u.givenName} ${u.familyName}`.trim() ||
        senderFallback("family", "human"),
    ]),
  );

  const thread: ThreadWithMessages = {
    id: raw.thread.id,
    threadKind: raw.thread.threadKind,
    studentId: raw.thread.studentId,
    studentDisplayName: studentName
      ? `${studentName.givenName} ${studentName.familyName}`.trim()
      : "your child",
    otherPersonName,
    counterpartySubtitle,
    messages: raw.messages.map((m) => {
      const relatedEvent =
        m.relatedEvent &&
        typeof m.relatedEvent === "object" &&
        "kind" in m.relatedEvent
          ? { kind: String((m.relatedEvent as { kind: unknown }).kind) }
          : null;
      // Re-render system bodies in family voice from the structured
      // payload. The stored body may have been written in a different
      // voice (or fall behind a renderer edit); the family-side surface
      // is the source of truth for what a guardian sees and must never
      // leak staff acronyms (PWN / ARD / FBA / …). Falls back to the
      // stored body if the payload is malformed or the kind has no
      // shipped family renderer yet.
      const body =
        m.origin === "system"
          ? renderSystemBodyForAudience(m.relatedEvent, m.body, "family")
          : m.body;
      // Per-message sender attribution. System rows render "The team";
      // human rows look up by senderPersonId so each speaker is named
      // correctly on multi-party threads. Deactivated senders (no row
      // returned by the directory) fall back to "Someone on the team"
      // rather than mis-attributing to the counterparty name. The four
      // fallback strings live in messaging-helpers' senderFallback so
      // the parent + CM surfaces stay in lockstep when copy edits land.
      const senderDisplayName =
        m.origin === "system"
          ? senderFallback("family", "system")
          : m.senderPersonId
            ? senderById.get(m.senderPersonId) ??
              senderFallback("family", "human")
            : senderFallback("family", "human");
      return {
        id: m.id,
        body,
        createdAt: m.createdAt,
        origin: m.origin,
        senderDisplayName,
        relatedEvent,
      };
    }),
  };

  // Visibility floor: even if services.messages.getThreadForPersona
  // returns a row, refuse to render if the thread's student is outside
  // this guardian's scope. The service helper's own audience-selector
  // check is the primary gate; this is the second line.
  if (thread.studentId !== null && !scope.studentIds.has(thread.studentId)) {
    notFound();
  }

  // Mark every message in this thread as read for this guardian. The
  // markRead helper is idempotent (upsert with updated readAt), so this
  // is safe on every render.
  //
  // TODO: when services.messages.markRead is wrapped in a server action
  // it should run post-render via a useEffect on the client; for now the
  // server-component invocation matches the Phase 1 contract in the spec.
  const messageIds = thread.messages.map((m) => m.id);
  if (messageIds.length > 0) {
    await services.messages.markRead(
      services.db,
      messageIds,
      persona.personId,
    );
  }

  const chronological = [...thread.messages].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );

  return (
    <FamilyShell persona={persona} nav={nav} hideAskCta>
      <div
        className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
      >
        <Link
          href="/parent/messages"
          className="inline-flex items-center gap-1.5 text-xs"
          style={{ color: "var(--shell-accent)" }}
        >
          <ArrowLeft size={12} strokeWidth={1.75} />
          Back to messages
        </Link>

        <header
          className="mt-4 overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div
            className="px-5 py-5 md:px-8 md:py-6"
            style={{
              background: "#fafaff",
              borderBottom: "1px solid var(--shell-hairline)",
            }}
          >
            <div
              className="text-[10px] font-medium uppercase tracking-[0.16em]"
              style={{ color: "var(--shell-accent)" }}
            >
              {threadEyebrow(thread)}
            </div>
            <h1
              className="mt-2 font-semibold tracking-tight"
              style={{ fontSize: 24, letterSpacing: -0.3 }}
            >
              {threadTitle(thread)}
            </h1>
            {/*
             * Counterparty subtitle — computed in services.messages
             * .resolveCounterparty (plan_team: role count;
             * district_announcement: audience-kinds list; parent_cm_1to1:
             * "Case manager" / "Guardian"). Surfaces under the title so
             * the family sees who the conversation actually reaches; the
             * inbox row carries the same subtitle so the two surfaces
             * agree.
             */}
            {thread.counterpartySubtitle ? (
              <p
                className="mt-1 text-xs leading-relaxed"
                style={{ color: "var(--shell-muted)" }}
              >
                {thread.counterpartySubtitle}
              </p>
            ) : null}
            <div className="mt-3">
              <AudiencePill audience={audienceForThreadKind(thread.threadKind)} />
            </div>
          </div>
        </header>

        <section className="mt-7">
          <DisclosureCard
            audience="family"
            headline="You have a right to be informed"
            summary={
              <>
                The school has to tell you about the meeting and the plan
                early enough that you can take part. This space is one of the
                ways the team keeps you in the loop.
              </>
            }
            citation={{
              ref: "34 CFR §300.322 / 19 TAC §89.1050(d) · OBL-007",
              text: "Each public agency must take steps to ensure that one or both of the parents of a child with a disability are present at each IEP Team meeting or are afforded the opportunity to participate, including— (1) Notifying parents of the meeting early enough to ensure that they will have an opportunity to attend...",
            }}
          />
        </section>

        <section className="mt-7">
          {chronological.length === 0 ? (
            <EmptyThread />
          ) : (
            <ol
              className="flex flex-col gap-3"
              data-shows="thread-messages"
            >
              {chronological.map((m) => (
                <MessageRow key={m.id} message={m} />
              ))}
            </ol>
          )}
        </section>

        <ParentComposer
          threadId={thread.id}
          recipientName={thread.otherPersonName}
          sent={composerSent}
          error={composerError}
        />
      </div>
    </FamilyShell>
  );
}

// Family-voice composer. Plain HTML form posting to the server action;
// no client JS required. The textarea is the load-bearing input; the
// hidden threadId carries the audience-resolution key the server-side
// gate enforces. Made sticky to the viewport bottom on wider screens so
// the family can keep reading the transcript without losing their
// drafting space — the spec calls this out as a "if practical"
// affordance and the body of a 1:1 thread is short enough to make it
// natural.
function ParentComposer({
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
      className="mt-7 md:sticky md:bottom-3"
      data-shows="thread-composer"
    >
      <form
        action={sendParentMessageAction}
        className="overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <input type="hidden" name="threadId" value={threadId} />
        <div
          className="px-5 py-3"
          style={{
            background: "#fafaff",
            borderBottom: "1px solid var(--shell-hairline)",
          }}
        >
          <div
            className="text-[10px] font-medium uppercase tracking-[0.16em]"
            style={{ color: "var(--shell-accent)" }}
          >
            Write a note to the team
          </div>
          <p
            className="mt-1 text-xs leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {recipientName} will see this in their inbox. Plain language is
            fine — write the way you would talk at a meeting.
          </p>
        </div>
        <label htmlFor="parent-composer-body" className="sr-only">
          Message to {recipientName}
        </label>
        <textarea
          id="parent-composer-body"
          name="body"
          required
          minLength={1}
          maxLength={4000}
          rows={4}
          placeholder="Type your note here. The team usually replies within a school day or two."
          className="block w-full resize-y border-0 px-5 py-4 text-sm leading-relaxed focus:outline-none focus:ring-0"
          style={{
            background: "white",
            color: "var(--shell-ink)",
          }}
        />
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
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
                We couldn&rsquo;t send your note: {error}
              </span>
            ) : sent ? (
              <span style={{ color: "var(--shell-accent)" }}>
                Your note was sent.
              </span>
            ) : (
              <span>Up to 4,000 characters.</span>
            )}
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium"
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

function MessageRow({ message }: { message: ThreadMessageShape }) {
  const isSystem = message.origin === "system";
  return (
    <li
      className="rounded-lg border bg-white px-4 py-3"
      style={{
        borderColor: "var(--shell-hairline)",
        background: isSystem ? "#fafaf7" : "#ffffff",
      }}
      data-message-origin={message.origin}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span
          className="text-xs font-medium uppercase tracking-wider"
          style={{
            color: isSystem ? "var(--shell-muted)" : "var(--shell-ink)",
          }}
        >
          {isSystem
            ? systemMessageEyebrow(message.relatedEvent?.kind)
            : message.senderDisplayName}
        </span>
        <span className="text-[11px]" style={{ color: "var(--shell-muted)" }}>
          {formatTimestamp(message.createdAt)}
        </span>
      </div>
      <p
        className="mt-1.5 text-sm leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {message.body}
      </p>
    </li>
  );
}

function EmptyThread() {
  return (
    <div
      className="rounded-lg border bg-white px-5 py-6 text-sm leading-relaxed"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
    >
      No messages in this conversation yet.
    </div>
  );
}

// Family-voice eyebrow above the thread title. Acts as the
// threadKind discriminator on the detail surface, mirroring the
// muted-strip cue rendered on each inbox row so the two surfaces tell
// the same story about what kind of conversation this is. The eyebrow
// stays scoped to the student where one exists; district notes drop
// the student because they aren't student-scoped.
function threadEyebrow(thread: ThreadWithMessages): string {
  const student = thread.studentDisplayName || "your child";
  switch (thread.threadKind) {
    case "parent_cm_1to1":
      return `One-on-one about ${student}’s plan`;
    case "plan_team":
    case "meeting_thread":
      return `Plan team for ${student}`;
    case "evaluation_thread":
    case "specialist_cm_per_eval":
      return `Evaluation team for ${student}`;
    case "discipline_review":
      return `Discipline review for ${student}`;
    case "district_announcement":
      return "A note from the district";
    default:
      return `A conversation about ${student}’s plan`;
  }
}

// Family-voice titles for the thread header. The title branches on the
// thread's canonical kind so a plan-team thread doesn't read as the
// awkward "Messages with The plan team" (the counterparty.displayName
// resolver returns a group label that doesn't compose into the 1:1
// title template). Each kind gets a sentence that reads naturally aloud
// — the family voice rule — and scopes the conversation to the student
// when relevant so a guardian with multiple children can tell which
// plan the thread is about.
function threadTitle(thread: ThreadWithMessages): string {
  const student = thread.studentDisplayName || "your child";
  switch (thread.threadKind) {
    case "parent_cm_1to1":
      return `Messages with ${thread.otherPersonName}`;
    case "plan_team":
    case "meeting_thread":
      return `Messages with ${student}’s plan team`;
    case "evaluation_thread":
    case "specialist_cm_per_eval":
      return `Messages about ${student}’s evaluation`;
    case "district_announcement":
      return "A note from the district";
    default:
      return `A conversation about ${student}’s plan`;
  }
}

// Plain-language label for a system message's event verb. The raw
// `relatedEvent.kind` strings are underscore identifiers
// ("pwn_delivered", "consent_requested", "meeting_consensus") matching
// the SystemMessageKind enum in @iep/domain/messaging — never surface
// those to the family directly. Every kind in SYSTEM_MESSAGE_KINDS must
// have a case here; the exhaustiveness check at the bottom of this
// function fails the build if a future kind is added without a label.
function systemMessageEyebrow(kind: string | undefined): string {
  if (!kind) return "From the team";
  const k = kind as SystemMessageKind;
  switch (k) {
    case "pwn_delivered":
      return "A letter about the plan was sent";
    case "pwn_acknowledged":
      return "You acknowledged the letter";
    case "pwn_aged_out":
      return "The letter aged out without a reply";
    case "consent_requested":
      return "A permission was requested";
    case "consent_received":
      return "You granted permission";
    case "consent_refused":
      return "You declined permission";
    case "consent_revoked":
      return "You took back permission";
    case "evaluation_opened":
      return "A new evaluation began";
    case "evaluation_reed_complete":
      return "The team finished reviewing what to evaluate";
    case "report_finalized":
      return "The evaluation report was finalized";
    case "eligibility_determined":
      return "An eligibility decision was made";
    case "meeting_scheduled":
      return "A meeting was scheduled";
    case "meeting_notice_sent":
      return "A meeting notice was sent";
    case "meeting_convened":
      return "The meeting began";
    case "meeting_consensus":
      return "The team reached agreement";
    case "meeting_finalized":
      return "The meeting record was finalized";
    case "ard_recess_started":
      return "The meeting was paused";
    case "ard_reconvened":
      return "The meeting picked back up";
    case "ard_forced":
      return "The school is going to put the plan in place";
    case "amendment_signed":
      return "A change to the plan was signed";
    case "amendment_revoked":
      return "A change to the plan was taken back";
    case "discipline_incident":
      return "An incident was recorded";
    case "mdr_scheduled":
      return "A discipline review was scheduled";
    case "manifestation_signed":
      return "A discipline review was completed";
    case "transfer_notice_sent":
      return "A transfer notice was sent";
    case "section504_finalized":
      return "The §504 plan was finalized";
    case "section504_safeguards_delivered":
      return "Your §504 rights were sent to you";
    default: {
      // Exhaustiveness check — if a new kind lands in
      // SYSTEM_MESSAGE_KINDS without a case above, `k` is no longer
      // narrowed to `never` here and the assignment fails type-check.
      // This is the build-time guarantee that the parent eyebrow set
      // stays in lockstep with the canonical enum.
      const _exhaustive: never = k;
      void _exhaustive;
      return "An update from the team";
    }
  }
}

function formatTimestamp(at: Date): string {
  return at.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

