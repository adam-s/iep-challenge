import {
  FeedRow,
  KindChip,
  type MessagingFeedRow,
  type ThreadAudience,
} from "@iep/ui";
import Link from "next/link";
import { FamilyShell } from "../../../components/shell/family-shell";
import { SectionHeader } from "../../../components/ui/section-header";
import { getServices } from "../../../lib/composition";
import {
  type AnyThreadKind,
  audienceForThreadKind,
  formatRelative,
  renderSystemBodyForAudience,
  senderFallback,
  threadKindLabel,
  trimPreview,
} from "../../../lib/messaging-helpers";
import { parentNav } from "../../../lib/parent-nav";
import { getCurrentPersona, requirePersonaKind } from "../../../lib/persona";

// Parent-side messaging inbox — Phase 2 of the messaging spec
// (temp/messaging-spec.md §7 "First shippable slice", §8 "Per-persona
// surfaces"). Read-only this cycle: the inbox lists every thread the
// guardian can see, derived through deriveVisibility + the rights graph.
// Composer + write paths land in Phase 3.
//
// Family voice throughout. No acronyms in chrome — the rights and laws
// surface through DisclosureCard inside the thread detail, not in
// inbox-row text. The shared @iep/ui/messaging BucketHeader is omitted
// here because its labels carry staff-shaped vocabulary ("ARD prep",
// "Mentioned"); the family inbox uses the calmer SectionHeader instead.

const nav = parentNav;

// Shape the route consumes from services.messages.listForPersona. Agent A
// is landing that helper in parallel; until it merges this route stubs
// the data load with placeholder constants and projects through the same
// shape so the wire-up is a one-line swap at merge.
//
// TODO: wire to services.messages.listForPersona when Agent A lands.
interface ThreadWithLastMessage {
  id: string;
  threadKind: AnyThreadKind;
  studentId: string | null;
  lastMessage: {
    id: string;
    body: string;
    createdAt: Date;
    origin: "human" | "system";
    relatedEvent: unknown;
  } | null;
  unreadCount: number;
  otherPersonName: string;
  counterpartySubtitle: string | null;
  studentDisplayName: string;
}

export default async function ParentMessagesInbox() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);

  const rawThreads = await services.messages.listForPersona(
    services.db,
    persona.personId,
    { limit: 50 },
  );

  const studentIds = Array.from(
    new Set(
      rawThreads
        .map((r) => r.thread.studentId)
        .filter((s): s is string => !!s),
    ),
  );
  const students =
    studentIds.length > 0
      ? await services.students.listStudentsById(services.db, studentIds)
      : [];
  const studentMap = new Map(
    students.map((s) => [s.id, `${s.givenName} ${s.familyName}`.trim()]),
  );

  // Resolve the counterparty (case manager) display per thread. The
  // edges array is already loaded above for the visibility scope; we
  // pass it through so the helper doesn't re-load the graph per row.
  const counterparties = await Promise.all(
    rawThreads.map((r) =>
      services.messages.resolveCounterparty(services.db, {
        thread: r.thread,
        viewerPersonId: persona.personId,
        edges,
      }),
    ),
  );

  const threads: ThreadWithLastMessage[] = rawThreads.map((r, i) => ({
    id: r.thread.id,
    threadKind: r.thread.threadKind,
    studentId: r.thread.studentId,
    lastMessage: r.lastMessage
      ? {
          id: r.lastMessage.id,
          body: r.lastMessage.body,
          createdAt: r.lastMessage.createdAt,
          origin: r.lastMessage.origin,
          relatedEvent: r.lastMessage.relatedEvent,
        }
      : null,
    unreadCount: r.unreadCount,
    otherPersonName:
      counterparties[i]?.displayName ?? senderFallback("family", "system"),
    counterpartySubtitle: counterparties[i]?.subtitle ?? null,
    studentDisplayName: r.thread.studentId
      ? (studentMap.get(r.thread.studentId) ?? "Your child")
      : "",
  }));

  // Visibility-gate the inbox against the guardian's scope. The audience
  // selector resolution in @iep/services should already do this, but the
  // route enforces the floor: a thread for a student outside this
  // guardian's scope.studentIds never renders.
  const visibleThreads = threads.filter(
    (t) => t.studentId === null || scope.studentIds.has(t.studentId),
  );

  return (
    <FamilyShell persona={persona} nav={nav}>
      <div
        className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
      >
        <header className="mb-7 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div
              className="text-[10px] font-medium uppercase tracking-[0.16em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Family portal
            </div>
            <h1
              className="mt-2 font-semibold tracking-tight"
              style={{ fontSize: 28, color: "var(--shell-ink)" }}
            >
              Messages
            </h1>
            <p
              className="mt-2 max-w-prose text-sm leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              Anything the team has sent you, all in one place.
            </p>
          </div>
          <Link
            href="/parent/messages/new"
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md px-3.5 py-1.5 text-sm font-medium text-white md:self-auto"
            style={{ background: "var(--shell-accent)" }}
          >
            Start new
          </Link>
        </header>

        {visibleThreads.length === 0 ? (
          <EmptyState />
        ) : (
          <ThreadList threads={visibleThreads} />
        )}
      </div>
    </FamilyShell>
  );
}

function ThreadList({ threads }: { threads: ThreadWithLastMessage[] }) {
  return (
    <section className="mb-9">
      <SectionHeader
        title="Conversations with the team"
        subtitle={`${threads.length} ${threads.length === 1 ? "thread" : "threads"}`}
      />
      <ul
        className="overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {threads.map((t) => {
          const kindLabel = threadKindLabel(t.threadKind, "family");
          const counterpartySubtitle = t.counterpartySubtitle;
          return (
            <li
              key={t.id}
              className="border-b last:border-b-0"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              <Link
                href={`/parent/messages/${t.id}`}
                className="block hover:bg-[#fafaff]"
              >
                {/*
                 * threadKind discriminator + counterparty subtitle live in
                 * FeedRow's `kindChip` + `subtitleLine` slots. The shared
                 * primitive now carries both — see packages/ui/src/messaging/
                 * FeedRow.tsx. The kind chip names the conversation shape
                 * ("1:1" / "Plan team") alongside the counterparty header;
                 * the subtitle line surfaces the role breakdown computed by
                 * `services.messages.resolveCounterparty` (plan_team: role
                 * count; district_announcement: audience-kinds list).
                 */}
                <FeedRow
                  row={projectThreadToFeedRow(t)}
                  kindChip={kindLabel ? <KindChip>{kindLabel}</KindChip> : null}
                  subtitleLine={counterpartySubtitle ?? null}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function EmptyState() {
  return (
    <div
      className="rounded-lg border bg-white px-5 py-6 text-sm leading-relaxed"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
    >
      <p className="font-medium">Nothing yet.</p>
      <p className="mt-1" style={{ color: "var(--shell-muted)" }}>
        The team will message you here when there&rsquo;s news about your
        child&rsquo;s plan.
      </p>
    </div>
  );
}

// Projects a guardian-scope thread row into the MessagingFeedRow shape the
// shared @iep/ui/messaging primitives consume. The audience pill branches
// on the thread's canonical kind (see audienceForThreadKind above) — the
// previous "family_plus_team for every row" hard-code mis-labelled
// plan_team and evaluation threads, which speak to a wider audience than
// the parent_cm_1to1 channel. The mapping is the single source of truth
// shared with the thread-detail header.
function projectThreadToFeedRow(t: ThreadWithLastMessage): MessagingFeedRow {
  const audience: ThreadAudience = audienceForThreadKind(t.threadKind);
  // System-message previews re-render in family voice from the
  // structured payload so the inbox row never leaks staff acronyms
  // (PWN / ARD / FBA / …) even if the stored body is staff voice.
  const previewSource =
    t.lastMessage?.origin === "system"
      ? renderSystemBodyForAudience(
          t.lastMessage.relatedEvent,
          t.lastMessage.body,
          "family",
        )
      : t.lastMessage?.body ?? "";
  const preview = previewSource;
  const lastActivityAbsolute = formatRelative(t.lastMessage?.createdAt ?? null);
  return {
    kind: "messaging",
    threadId: t.id,
    bucket: "awaiting_reply",
    student: {
      id: t.studentId ?? t.id,
      displayName: t.studentDisplayName,
    },
    subject: t.otherPersonName,
    preview: trimPreview(preview),
    authorDisplay: t.otherPersonName,
    authorRoleShort: "Team",
    audience,
    lastActivityAbsolute,
    unreadCount: t.unreadCount,
    verb: "Open thread",
    justification:
      t.unreadCount > 0
        ? `${t.unreadCount} new from ${t.otherPersonName}.`
        : `Conversation with ${t.otherPersonName}.`,
  };
}

