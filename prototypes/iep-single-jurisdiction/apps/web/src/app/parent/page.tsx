import { consentTypeLabel } from "@iep/domain/consent";
import { CalendarDays, FileText, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { FamilyShell } from "../../components/shell/family-shell";
import { SectionHeader } from "../../components/ui/section-header";
import { getServices } from "../../lib/composition";
import { formatRelative } from "../../lib/messaging-helpers";
import { parentNav } from "../../lib/parent-nav";
import { getCurrentPersona, requirePersonaKind } from "../../lib/persona";

const nav = parentNav;

export default async function ParentLanding() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  const [students, allMeetings, consents, allPwns, notices] = await Promise.all(
    [
      studentIds.length
        ? services.students.listStudentsById(services.db, studentIds)
        : Promise.resolve([]),
      services.atlas.meetings(services.db, { limit: 200 }),
      studentIds.length
        ? services.consents.listForStudents(services.db, studentIds)
        : Promise.resolve([]),
      services.pwns.list(services.db, { limit: 200 }),
      services.notices.listForRecipient(services.db, persona.personId, {
        unacknowledgedOnly: true,
      }),
    ],
  );

  // Hide notices the school has queued but not actually delivered yet.
  // A notice without a deliveredAt timestamp is in the CM's outbox; it
  // doesn't belong in the parent's "decisions waiting on you" pile
  // until the school has sent it.
  const deliveredNotices = notices.filter((n) => n.deliveredAt !== null);

  const child = students[0];

  // Filter to this family's IEP versions.
  const inScope = scope.iepVersionIds;
  const meetingsForFamily = allMeetings.filter((m) =>
    inScope.has(m.iepVersionId),
  );
  const now = new Date();
  const upcomingMeetings = meetingsForFamily
    .filter((m) => m.scheduledAt && !m.finalizedAt && m.scheduledAt >= now)
    .sort((a, b) => a.scheduledAt!.getTime() - b.scheduledAt!.getTime())
    .slice(0, 3);

  // PWNs delivered to this family that haven't been acknowledged yet.
  const studentIdSet = new Set(studentIds);
  const pwnsToReview = allPwns.filter(
    (p) =>
      studentIdSet.has(p.studentId) &&
      (p.status === "delivered" || p.status === "unacknowledged_after_window"),
  );

  // Consents the family hasn't yet decided on.
  const openConsents = consents.filter((c) => c.status === "requested");

  return (
    <FamilyShell persona={persona} nav={nav}>
      <div
        className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
        data-page-mode="focus"
      >
        <Greeting persona={persona} child={child} />
        {child ? (
          <>
            <DecisionsList
              openConsents={openConsents}
              pwnsToReview={pwnsToReview}
              notices={deliveredNotices}
            />
            <ComingUp meetings={upcomingMeetings} />
          </>
        ) : (
          <NoChildState />
        )}
        <Footer />
      </div>
    </FamilyShell>
  );
}

function Greeting({
  persona,
  child,
}: {
  persona: { displayName: string };
  child?: { givenName: string; familyName: string; grade: string | null };
}) {
  return (
    <header className="mb-7">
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
        Welcome back, {firstName(persona.displayName)}.
      </h1>
      {child ? (
        <p
          className="mt-2 text-sm leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          Here&rsquo;s where {child.givenName}&rsquo;s plan stands today, and
          anything the team needs from you.
        </p>
      ) : null}
    </header>
  );
}

interface ConsentRow {
  id: string;
  consentType: string;
  requestedAt: Date | null;
}
interface PwnRow {
  id: string;
  triggerEvent: string;
  deliveredAt: Date | null;
}
interface NoticeRow {
  id: string;
  responsibilityRef: string;
  deliveredAt: Date | null;
}

function DecisionsList({
  openConsents,
  pwnsToReview,
  notices,
}: {
  openConsents: ConsentRow[];
  pwnsToReview: PwnRow[];
  notices: NoticeRow[];
}) {
  const total = openConsents.length + pwnsToReview.length + notices.length;
  return (
    <section className="mb-9">
      <SectionHeader
        title="Decisions waiting on you"
        subtitle={
          total === 0 ? "All caught up." : `${total} ${total === 1 ? "item" : "items"}`
        }
      />
      {total === 0 ? (
        <CalmCard>
          You&rsquo;re all caught up — nothing needs your decision right now.
        </CalmCard>
      ) : (
        <ul className="flex flex-col gap-2">
          {openConsents.map((c) => (
            <DecisionRow
              key={`consent-${c.id}`}
              href="/parent/consents"
              icon={<ShieldCheck size={16} strokeWidth={1.75} />}
              title={consentTypeLabel(c.consentType)}
              detail={`Asked ${formatRelative(c.requestedAt, {
                granularity: "day",
                nullLabel: "recently",
                dayThreshold: 30,
              })} — the team can’t move forward until you decide.`}
              action="Review and decide"
            />
          ))}
          {pwnsToReview.map((p) => (
            <DecisionRow
              key={`pwn-${p.id}`}
              href={`/parent/pwns/${p.id}`}
              act="pwn.open"
              actSubject={p.id}
              queueKind="pwn-delivered"
              icon={<FileText size={16} strokeWidth={1.75} />}
              title={pwnVerbLabel(p.triggerEvent)}
              detail={`Sent ${formatRelative(p.deliveredAt, {
                granularity: "day",
                nullLabel: "recently",
                dayThreshold: 30,
              })}. Please read and acknowledge.`}
              action="Read letter"
            />
          ))}
          {notices.map((n) => (
            <DecisionRow
              key={`notice-${n.id}`}
              href={`/parent/notices/${n.id}`}
              act="notice.open"
              actSubject={n.id}
              queueKind="notice-pending"
              icon={<FileText size={16} strokeWidth={1.75} />}
              title={noticeTitle(n.responsibilityRef)}
              detail={`Sent ${formatRelative(n.deliveredAt, {
                granularity: "day",
                nullLabel: "recently",
                dayThreshold: 30,
              })}.`}
              action="Open"
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ComingUp({
  meetings,
}: {
  meetings: { meetingId: string; subtype: string; scheduledAt: Date | null }[];
}) {
  return (
    <section className="mb-9">
      <SectionHeader title="Coming up" subtitle="Meetings about your child" />
      {meetings.length === 0 ? (
        <CalmCard>No meetings scheduled right now.</CalmCard>
      ) : (
        <ul className="flex flex-col gap-2">
          {meetings.map((m) => (
            <li key={m.meetingId}>
              <Link
                href={`/parent/meetings/${m.meetingId}`}
                className="flex items-center gap-4 rounded-lg border bg-white px-4 py-3 hover:border-[var(--shell-accent)]"
                style={{ borderColor: "var(--shell-hairline)" }}
              >
                <span
                  aria-hidden
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
                  style={{
                    background: "#eef0fb",
                    color: "var(--shell-accent)",
                  }}
                >
                  <CalendarDays size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className="text-sm font-medium"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {meetingSubtypeLabel(m.subtype)}
                  </div>
                  <div
                    className="mt-0.5 text-xs"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {formatMeetingDate(m.scheduledAt)}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function NoChildState() {
  return (
    <CalmCard>
      We don&rsquo;t have a child linked to your account yet. The school can
      add the connection — message the team to get started.
    </CalmCard>
  );
}

function Footer() {
  return (
    <p
      className="mt-10 text-xs leading-relaxed"
      style={{ color: "var(--shell-muted)" }}
    >
      You can review every decision the school records about your child in
      &ldquo;Permissions&rdquo;. Translator help is always available — message
      the team and ask.
    </p>
  );
}

function DecisionRow({
  icon,
  title,
  detail,
  action,
  href,
  act,
  actSubject,
  queueKind,
}: {
  icon: React.ReactNode;
  title: string;
  detail: string;
  action: string;
  href?: string;
  // Optional harness instrumentation — when set, the rendered <Link>
  // carries data-act + data-subject so the control-room engine can
  // drive "guardian opens this notice/pwn" without text-content
  // selectors.
  act?: string;
  actSubject?: string;
  // Optional queue-row marker — when set, the rendered <li> carries
  // data-shows='queue-item' + data-queue-kind so the harness's
  // agreement check has a rendered counterpart for derive's
  // notice-* / pwn-* / amendment-* emissions.
  queueKind?: string;
}) {
  const inner = (
    <>
      <span
        aria-hidden
        className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
        style={{ background: "#eef0fb", color: "var(--shell-accent)" }}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          {title}
        </div>
        <p className="mt-0.5 text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          {detail}
        </p>
      </div>
      <span
        className="self-center text-xs font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        {action} →
      </span>
    </>
  );

  if (href) {
    return (
      <li
        data-shows={queueKind ? "queue-item" : undefined}
        data-queue-kind={queueKind}
        data-subject={queueKind ? actSubject : undefined}
      >
        <Link
          href={href}
          data-act={act}
          data-subject={actSubject}
          className="flex items-start gap-4 rounded-lg border bg-white px-4 py-3 transition-colors hover:bg-[#fafaff]"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {inner}
        </Link>
      </li>
    );
  }
  return (
    <li
      className="flex items-start gap-4 rounded-lg border bg-white px-4 py-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      {inner}
    </li>
  );
}

function CalmCard({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="rounded-lg border bg-white px-4 py-5 text-sm"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-muted)",
      }}
    >
      {children}
    </div>
  );
}

function pwnVerbLabel(triggerEvent: string): string {
  switch (triggerEvent) {
    case "evaluation_proposal":
      return "Letter about an evaluation";
    case "placement_change":
      return "Letter about a change in services";
    case "graduation":
      return "Letter about graduation";
    case "transfer":
      return "Letter about a transfer";
    default:
      return "A letter about the plan";
  }
}

// Plain-language titles for implementation_notice rows. The
// responsibilityRef vocabulary is created by IEP finalize fan-out and
// by responsibility-edge writers; the parent shouldn't see raw
// "MUST_BE_INFORMED_OF this IEP version" text.
function noticeTitle(responsibilityRef: string): string {
  if (responsibilityRef === "transfer_of_rights_notice") {
    return "Transfer-of-rights notice";
  }
  if (responsibilityRef.startsWith("MUST_BE_INFORMED_OF")) {
    return "Your child's plan is in effect";
  }
  if (responsibilityRef.startsWith("review and acknowledge")) {
    return "A change was made to the plan";
  }
  if (responsibilityRef.startsWith("RESPONSIBLE_FOR")) {
    return "A goal was assigned on the plan";
  }
  if (responsibilityRef.startsWith("implements")) {
    return "An implementer was assigned on the plan";
  }
  return "A new message about the plan";
}

function meetingSubtypeLabel(subtype: string): string {
  switch (subtype) {
    case "annual":
      return "Yearly plan review";
    case "initial_post_fie":
      return "First plan meeting";
    case "reevaluation":
      return "Re-evaluation meeting";
    case "amendment_without_meeting":
      return "Plan update";
    case "manifestation_determination":
      return "Discipline review";
    case "transition":
      return "Transition planning meeting";
    case "dismissal_exit":
      return "Exit-from-services meeting";
    default:
      return subtype.replaceAll("_", " ");
  }
}

function formatMeetingDate(at: Date | null): string {
  if (!at) return "Date to be confirmed";
  return at.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function firstName(displayName: string): string {
  return displayName.trim().split(/\s+/)[0] ?? displayName;
}
