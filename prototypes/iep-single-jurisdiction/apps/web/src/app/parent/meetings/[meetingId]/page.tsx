import {
  type ARDParticipant,
  type ARDSubtype,
} from "@iep/domain/machines";
import { DisclosureCard } from "@iep/ui";
import { ArrowLeft, CalendarCheck, Users } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FamilyShell } from "../../../../components/shell/family-shell";
import { getServices } from "../../../../lib/composition";
import { parentNav } from "../../../../lib/parent-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";

// Parent-side meeting prep corridor. Read-only this cycle (no RSVP).
// Plain-language family voice — no "ARD", no "IEP" in chrome.

interface RouteParams {
  params: Promise<{ meetingId: string }>;
}

export default async function ParentMeetingPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const { meetingId } = await params;
  const services = await getServices();

  const meeting = await services.ieps.getMeetingById(services.db, meetingId);
  if (!meeting) notFound();

  const version = await services.ieps.getVersion(
    services.db,
    meeting.iepVersionId,
  );
  if (!version) notFound();

  const iep = await services.ieps.getIep(services.db, version.iepId);
  if (!iep) notFound();

  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  if (!scope.studentIds.has(iep.studentId)) notFound();

  const student = await services.students.getStudent(services.db, iep.studentId);
  if (!student) notFound();

  const ardCtx = services.ard.currentContext(version.currentSnapshot);
  const participants = ardCtx.participants;
  const participantIds = Array.from(
    new Set(participants.map((p) => p.personId)),
  );
  const users =
    participantIds.length === 0
      ? []
      : await services.directory.listUsersById(services.db, participantIds);
  const nameById = new Map(
    users.map((u) => [u.id, `${u.givenName} ${u.familyName}`.trim()]),
  );

  const familyVoice = familyVoiceFor(meeting.subtype);

  return (
    <FamilyShell persona={persona} nav={parentNav}>
      <div
        className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
      >
        <Link
          href="/parent"
          className="inline-flex items-center gap-1.5 text-xs"
          style={{ color: "var(--shell-accent)" }}
        >
          <ArrowLeft size={12} strokeWidth={1.75} />
          Back home
        </Link>

        <header
          className="mt-4 overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div
            className="px-5 py-5 md:px-8 md:py-7"
            style={{
              background: "#fafaff",
              borderBottom: "1px solid var(--shell-hairline)",
            }}
          >
            <div
              className="text-[10px] font-medium uppercase tracking-[0.16em]"
              style={{ color: "var(--shell-accent)" }}
            >
              A meeting about {student.givenName}&rsquo;s plan
            </div>
            <h1
              className="mt-2 font-semibold tracking-tight"
              style={{ fontSize: 26, letterSpacing: -0.5 }}
            >
              {familyVoice.title}
            </h1>
            <div
              className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
              style={{ color: "var(--shell-ink)" }}
            >
              {meeting.scheduledAt ? (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarCheck
                    size={13}
                    strokeWidth={1.75}
                    style={{ color: "var(--shell-accent)" }}
                  />
                  {formatLong(meeting.scheduledAt)}
                </span>
              ) : (
                <span
                  className="text-sm"
                  style={{ color: "var(--shell-muted)" }}
                >
                  Date to be confirmed.
                </span>
              )}
            </div>
          </div>
        </header>

        <Section title="Why we’re meeting">
          <p
            className="max-w-prose text-[16px] leading-relaxed"
            style={{ color: "var(--shell-ink)" }}
          >
            {familyVoice.why}
          </p>
        </Section>

        {participants.length > 0 ? (
          <Section
            title="Who’ll be there"
            icon={<Users size={13} strokeWidth={1.75} />}
          >
            <ul
              className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border bg-white sm:grid-cols-2"
              style={{
                borderColor: "var(--shell-hairline)",
                background: "var(--shell-hairline)",
              }}
            >
              {participants.map((p) => (
                <ParticipantRow
                  key={`${p.personId}-${p.requiredRole}`}
                  participant={p}
                  displayName={nameById.get(p.personId) ?? "A team member"}
                />
              ))}
            </ul>
          </Section>
        ) : null}

        {familyVoice.onTheTable.length > 0 ? (
          <Section title="What’s on the table">
            <p
              className="text-sm"
              style={{ color: "var(--shell-muted)" }}
            >
              These are the questions the team would like to land. Nothing is
              decided yet.
            </p>
            <ul className="mt-3 space-y-2">
              {familyVoice.onTheTable.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-[15px] leading-relaxed"
                  style={{ color: "var(--shell-ink)" }}
                >
                  <span
                    aria-hidden
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: "var(--shell-accent)" }}
                  />
                  {item}
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        <Section title="Your rights">
          <DisclosureCard
            audience="family"
            headline="You have a seat at the table"
            summary={
              <>
                The school has to make a real effort to have one or both
                parents at the meeting. That means telling you about it early
                enough that you can come, and picking a time and place that
                works for you.
              </>
            }
            citation={{
              ref: "34 CFR §300.322(a) / OBL-007",
              text: "Each public agency must take steps to ensure that one or both of the parents of a child with a disability are present at each IEP Team meeting or are afforded the opportunity to participate, including— (1) Notifying parents of the meeting early enough to ensure that they will have an opportunity to attend; and (2) Scheduling the meeting at a mutually agreed on time and place.",
            }}
          />
        </Section>
      </div>
    </FamilyShell>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8">
      <h2
        className="inline-flex items-center gap-2 font-semibold tracking-tight"
        style={{ fontSize: 18, color: "var(--shell-ink)" }}
      >
        {icon ? (
          <span style={{ color: "var(--shell-accent)" }}>{icon}</span>
        ) : null}
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function ParticipantRow({
  participant,
  displayName,
}: {
  participant: ARDParticipant;
  displayName: string;
}) {
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <li className="flex items-center gap-3 bg-white px-4 py-3">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-medium text-white"
        style={{ background: "var(--shell-accent)" }}
      >
        {initials || "?"}
      </span>
      <div>
        <div
          className="text-sm font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          {displayName}
        </div>
        <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
          {familyVoiceRoleLabel(participant.requiredRole)}
        </div>
      </div>
    </li>
  );
}

// Family-voice mirror of humanizeArdRole. The shared @iep/domain helper
// is operator-facing and renders "LEA representative" / "Gen-ed teacher";
// the family portal needs the same role-set in plain language. Falls
// back to the raw value to keep unknown future roles visible.
function familyVoiceRoleLabel(role: string): string {
  switch (role) {
    case "lea_representative":
      return "School district representative";
    case "gen_ed_teacher":
      return "General-education teacher";
    case "special_ed_teacher":
      return "Special-education teacher";
    case "evaluator":
      return "Evaluator";
    case "parent":
      return "Parent / guardian";
    case "transition_designee":
      return "Transition specialist";
    case "related_service_provider":
      return "Related-service provider";
    case "interpreter":
      return "Interpreter";
    case "advocate":
      return "Advocate";
    case "other":
      return "Other team member";
    default:
      return role.replaceAll("_", " ");
  }
}

interface FamilyVoice {
  title: string;
  why: string;
  onTheTable: string[];
}

// Bridge the persisted subtype enum to the plain-language map in CLAUDE.md.
// Schema values: annual | initial_post_fie | manifestation_determination |
// transition | dismissal_exit | amendment_without_meeting | reevaluation.
function familyVoiceFor(subtype: ARDSubtype): FamilyVoice {
  switch (subtype) {
    case "initial_post_fie":
      return {
        title: "Deciding the first plan",
        why: "We're meeting to decide if your child needs special education supports.",
        onTheTable: [
          "Whether your child qualifies",
          "What the plan would include if so",
          "What you agree with",
        ],
      };
    case "annual":
      return {
        title: "This year's plan review",
        why: "Once a year, the team reviews the whole plan together. This is that meeting.",
        onTheTable: [
          "How this year's goals went",
          "Next year's goals",
          "Services for next year",
          "Where supports happen",
        ],
      };
    case "amendment_without_meeting":
      return {
        title: "A change to part of the plan",
        why: "The team would like to change a specific piece of the plan.",
        onTheTable: [
          "What the team wants to change",
          "Why the change is being proposed",
          "What you agree with",
        ],
      };
    case "reevaluation":
      return {
        title: "Looking again at what your child needs",
        why: "It's time to look again at how your child is doing and what they need.",
        onTheTable: [
          "What we already know",
          "What new information would help",
          "Whether new testing is needed",
        ],
      };
    case "manifestation_determination":
      return {
        title: "Looking at the behavior and the plan together",
        why: "When a removal lasts long enough, the team looks at whether the behavior is connected to the disability.",
        onTheTable: [
          "Whether the behavior was connected to the disability",
          "Whether the plan was being followed",
          "What happens next",
        ],
      };
    case "transition":
      return {
        title: "Planning for what comes after school",
        why: "The team is looking ahead to life after high school and what supports get your child there.",
        onTheTable: [
          "Goals for after school",
          "Skills to build now",
          "Services that support the path",
        ],
      };
    case "dismissal_exit":
      return {
        title: "Looking at whether supports are still needed",
        why: "The team is meeting to consider whether your child still needs special education supports.",
        onTheTable: [
          "What's changed",
          "What the team recommends",
          "What you agree with",
        ],
      };
    default:
      return {
        title: "A meeting about the plan",
        why: "The team is meeting about your child's plan.",
        onTheTable: [],
      };
  }
}

function formatLong(at: Date): string {
  return at.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}
