import {
  type ARDParticipant,
  type ARDRequiredRole,
  type ARDState,
  humanizeArdRole,
  listParticipantCandidates,
  recordingGate,
} from "@iep/domain/machines";
import { ArrowLeft, LayoutGrid } from "lucide-react";
import { notFound } from "next/navigation";
import {
  AppShell,
  type NavSection,
} from "../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../components/shell/page-header";
import { SectionHeader } from "../../../../../components/ui/section-header";
import { getServices } from "../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../lib/persona";
import {
  type AttendanceRoleGroup,
  type AttendanceRow,
  AttendancePanel,
} from "./attendance-panel";
import { ConsensusCard } from "./consensus-card";
import { ConveneCard } from "./convene-card";
import { FinalizeCard } from "./finalize-card";
import { FinalizedPanel } from "./finalized-panel";
import { PrepAction } from "./prep-action";
import { RecessCard } from "./recess-card";
import {
  SignaturePanel,
  type SignatureRow,
} from "./signature-panel";
import { SpecialFactorsCard } from "./special-factors-card";

const SPECIAL_FACTORS = [
  {
    key: "behavior_impedes_learning",
    label: "Behavior impedes learning",
    helper:
      "If the child's behavior impedes their own or others' learning, consider positive behavioral interventions and supports.",
  },
  {
    key: "limited_english_proficiency",
    label: "Limited English proficiency",
    helper:
      "Consider the language needs of the child as those needs relate to the IEP.",
  },
  {
    key: "blind_or_visually_impaired",
    label: "Blind or visually impaired",
    helper:
      "Braille instruction and use of Braille are presumed; the team may find otherwise only after evaluation.",
  },
  {
    key: "deaf_or_hard_of_hearing",
    label: "Deaf or hard of hearing",
    helper:
      "Consider language and communication needs, opportunities for direct communication with peers and staff, and academic level.",
  },
  {
    key: "communication_needs",
    label: "Communication needs",
    helper: "Consider the communication needs of the child.",
  },
  {
    key: "assistive_technology",
    label: "Assistive technology",
    helper:
      "Consider whether the child needs assistive technology devices and services.",
  },
];

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [{ href: "/case-manager", label: "Caseload", icon: LayoutGrid }],
  },
];

interface RouteParams {
  params: Promise<{ meetingId: string }>;
}

export default async function MeetingPrepPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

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

  // Visibility gate: the student must be in the case manager's caseload.
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  if (!scope.studentIds.has(iep.studentId)) notFound();

  const student = await services.students.getStudent(
    services.db,
    iep.studentId,
  );
  if (!student) notFound();

  const ardState = services.ard.machine.getState(
    version.currentSnapshot,
  ) as ARDState;

  const ardCtx = services.ard.currentContext(version.currentSnapshot);

  // The ARD machine accepts \`record_attendance\` from BOTH \`notice_pending\`
  // and \`in_meeting\` (machine.ts lines 397-410, 412-419). Pre-meeting
  // attendance marking is procedurally normal — the case manager
  // confirms who's coming as people RSVP, then convenes only when the
  // quorum gate is satisfied. So render the attendance panel in both
  // states.
  const attendance =
    ardState === "in_meeting" || ardState === "notice_pending"
      ? await buildAttendance({
          services,
          studentId: student.id,
          edges,
          participants: ardCtx.participants,
          requiredRoles: ardCtx.requiredRoles,
        })
      : null;

  // Signature panel renders in BOTH \`reconciled\` and \`adjourned_recording\`:
  // sign-agreement is idempotent across both states, so each remaining
  // required-role participant can record their agreement after the
  // meeting transitions out of reconciled. The recordingGate needs
  // every required role to have agreement on file before finalize.
  const signatureRows: SignatureRow[] =
    ardState === "reconciled" || ardState === "adjourned_recording"
      ? await buildSignatureRows({
          services,
          participants: ardCtx.participants,
          actingPersonId: persona.personId,
        })
      : [];

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow={`Case manager · ${meetingSubtypeLabel(meeting.subtype)} prep`}
        title={`${student.givenName} ${student.familyName}`}
        description={`Plan version ${version.versionNumber} · ${meeting.scheduledAt ? `Scheduled for ${formatLong(meeting.scheduledAt)}` : "Date to be confirmed"}.`}
        actions={
          <a
            href={`/case-manager/students/${student.id}`}
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to student
          </a>
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <Timeline ardState={ardState} />
        {attendance && ardState === "notice_pending" ? (
          <>
            <AttendancePanel
              iepVersionId={version.id}
              meetingId={meetingId}
              groups={attendance.groups}
              missingCount={attendance.missingCount}
            />
            {/* Notice-pending: surface the convene CTA but gate it on
                quorum. The ARD machine rejects \`convene_meeting\` until
                every required role has an attended or excused
                participant. Without this gate, Casey clicks Convene and
                gets a state-machine rejection she has no UI path to
                resolve. */}
            <ConveneCard
              iepVersionId={version.id}
              meetingId={meetingId}
              quorumMet={attendance.missingCount === 0}
              missingCount={attendance.missingCount}
            />
          </>
        ) : attendance ? (
          <>
            <AttendancePanel
              iepVersionId={version.id}
              meetingId={meetingId}
              groups={attendance.groups}
              missingCount={attendance.missingCount}
            />
            <SpecialFactorsCard
              iepVersionId={version.id}
              meetingId={meetingId}
              factors={SPECIAL_FACTORS}
              initial={
                (meeting.specialFactorsConsidered as Record<
                  string,
                  boolean | undefined
                > | null) ?? {}
              }
            />
            <ConsensusCard
              iepVersionId={version.id}
              meetingId={meetingId}
              quorumMet={attendance.missingCount === 0}
            />
            <RecessCard
              iepVersionId={version.id}
              meetingId={meetingId}
              mode="in_meeting"
              carveOuts={{
                activePhysicalDanger: ardCtx.activePhysicalDanger,
                expellableOffense: ardCtx.expellableOffense,
              }}
              recess={{}}
            />
          </>
        ) : ardState === "reconciled" ? (
          <>
            <SectionHeader
              title="Signature ceremony"
              subtitle="Each required member signs separately; agreement is a distinct field."
            />
            <SignaturePanel
              iepVersionId={version.id}
              meetingId={meetingId}
              rows={signatureRows}
            />
            {/* OBL-019 + OBL-038 — from reconciled the recess transition is
                only valid after a participant has signed `disagree`. Until
                a dissent lands, hide the recess card; it surfaces the moment
                the dissent guard would trip finalize. */}
            {ardCtx.participants.some((p) => p.agreement === "disagree") ? (
              <RecessCard
                iepVersionId={version.id}
                meetingId={meetingId}
                mode="in_meeting"
                carveOuts={{
                  activePhysicalDanger: ardCtx.activePhysicalDanger,
                  expellableOffense: ardCtx.expellableOffense,
                }}
                recess={{}}
              />
            ) : null}
          </>
        ) : ardState === "recess_pending" ? (
          <>
            <SectionHeader
              title="On recess"
              subtitle="10-school-day reconvene window."
            />
            <RecessCard
              iepVersionId={version.id}
              meetingId={meetingId}
              mode="recess_pending"
              carveOuts={{
                activePhysicalDanger: ardCtx.activePhysicalDanger,
                expellableOffense: ardCtx.expellableOffense,
              }}
              recess={{
                startedAt: ardCtx.recessStartedAt,
                endsAt: ardCtx.recessEndsAt,
              }}
            />
          </>
        ) : ardState === "adjourned_recording" ? (
          <>
            <SectionHeader
              title="Wrap up the meeting"
              subtitle="Every required role records their agreement, the six special factors are confirmed, and finalize locks the plan."
            />
            <SignaturePanel
              iepVersionId={version.id}
              meetingId={meetingId}
              rows={signatureRows}
            />
            <SpecialFactorsCard
              iepVersionId={version.id}
              meetingId={meetingId}
              factors={SPECIAL_FACTORS}
              initial={
                (meeting.specialFactorsConsidered as Record<
                  string,
                  boolean | undefined
                > | null) ?? {}
              }
            />
            <FinalizeCard
              iepVersionId={version.id}
              meetingId={meetingId}
              gate={recordingGate(ardCtx)}
            />
          </>
        ) : ardState.startsWith("finalized") ? (
          <>
            <SectionHeader
              title="Plan status"
              subtitle="Where this plan sits in the amendment cycle."
            />
            <FinalizedPanel
              studentId={student.id}
              finalizedAt={ardCtx.finalizedAt}
              amendmentDraftStartedAt={ardCtx.amendmentDraftStartedAt}
              amendmentSignedAt={ardCtx.amendmentSignedAt}
              ardState={
                ardState as
                  | "finalized.locked"
                  | "finalized.amendment_drafting"
                  | "finalized.amendment_signed"
              }
            />
          </>
        ) : (
          <>
            <SectionHeader
              title="Next step"
              subtitle="What this state needs from you"
            />
            <PrepAction
              iepVersionId={version.id}
              meetingId={meetingId}
              ardState={ardState}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}

async function buildAttendance({
  services,
  studentId,
  edges,
  participants,
  requiredRoles,
}: {
  services: Awaited<ReturnType<typeof getServices>>;
  studentId: string;
  edges: Awaited<ReturnType<typeof services.rights.loadActiveEdges>>;
  participants: ARDParticipant[];
  requiredRoles: ARDRequiredRole[];
}): Promise<{ groups: AttendanceRoleGroup[]; missingCount: number }> {
  // Index existing participants by role. A given personId is mapped to
  // one requiredRole in the snapshot; we group by that role here.
  const byRole = new Map<ARDRequiredRole, ARDParticipant[]>();
  for (const p of participants) {
    const list = byRole.get(p.requiredRole) ?? [];
    list.push(p);
    byRole.set(p.requiredRole, list);
  }

  // For every required role that has no attended participant yet, ask
  // the graph for candidates. Roles with a graph hint return actual
  // user IDs; others return [] and the surface tells the CM to add
  // someone from the team directory.
  const rolesNeedingCandidates: ARDRequiredRole[] = requiredRoles.filter(
    (role) => !(byRole.get(role) ?? []).some((p) => Boolean(p.attendedAt)),
  );
  const candidatesByRole = listParticipantCandidates(
    edges,
    studentId,
    rolesNeedingCandidates,
  );

  // Roles with no graph hint (lea_representative, evaluator, etc.)
  // return [] from listParticipantCandidates by contract. For those
  // roles, fall back to the directory: pull every user with a matching
  // role-assignment so the CM can pick. Without this fallback the row
  // renders "No one on file" forever even though the seed has Casey +
  // Avery sitting there.
  const directoryRoleMap: Partial<Record<ARDRequiredRole, ("case_manager" | "administrator" | "teacher" | "specialist")[]>> = {
    lea_representative: ["administrator", "case_manager"],
  };
  for (const role of rolesNeedingCandidates) {
    const existing = candidatesByRole.get(role) ?? [];
    if (existing.length > 0) continue;
    const directoryRoles = directoryRoleMap[role];
    if (!directoryRoles) continue;
    const fallback = await services.directory.listUsersByRoles(
      services.db,
      directoryRoles,
    );
    candidatesByRole.set(
      role,
      fallback.map((u) => ({ userId: u.id })),
    );
  }

  // Gather every personId we need to look up: existing participants +
  // every candidate across every role.
  const allIds = new Set<string>();
  for (const p of participants) allIds.add(p.personId);
  for (const list of candidatesByRole.values()) {
    for (const c of list) allIds.add(c.userId);
  }
  const users =
    allIds.size === 0
      ? []
      : await services.directory.listUsersById(services.db, [...allIds]);
  const nameById = new Map(
    users.map((u) => [u.id, `${u.givenName} ${u.familyName}`.trim()]),
  );

  const groups: AttendanceRoleGroup[] = requiredRoles.map((role) => {
    const existing = byRole.get(role) ?? [];
    const seen = new Set(existing.map((p) => p.personId));
    const candidates = candidatesByRole.get(role) ?? [];
    const rows: AttendanceRow[] = [];
    for (const p of existing) {
      rows.push({
        personId: p.personId,
        displayName: nameById.get(p.personId) ?? "Unknown participant",
        requiredRole: role,
        attended: Boolean(p.attendedAt),
      });
    }
    for (const c of candidates) {
      if (seen.has(c.userId)) continue;
      rows.push({
        personId: c.userId,
        displayName: nameById.get(c.userId) ?? "Unknown person",
        requiredRole: role,
        attended: false,
      });
    }
    const satisfied = rows.some((r) => r.attended);
    return {
      role,
      roleLabel: humanizeArdRole(role),
      rows,
      satisfied,
    };
  });

  const missingCount = groups.filter((g) => !g.satisfied).length;
  return { groups, missingCount };
}

async function buildSignatureRows({
  services,
  participants,
  actingPersonId,
}: {
  services: Awaited<ReturnType<typeof getServices>>;
  participants: ARDParticipant[];
  actingPersonId: string;
}): Promise<SignatureRow[]> {
  const ids = Array.from(new Set(participants.map((p) => p.personId)));
  const users =
    ids.length === 0
      ? []
      : await services.directory.listUsersById(services.db, ids);
  const nameById = new Map(
    users.map((u) => [u.id, `${u.givenName} ${u.familyName}`.trim()]),
  );
  return participants.map((p) => ({
    personId: p.personId,
    displayName: nameById.get(p.personId) ?? "Unknown participant",
    requiredRoleLabel: humanizeArdRole(p.requiredRole),
    signedAt: p.signatureAt,
    agreement: p.agreement,
    isMe: p.personId === actingPersonId,
  }));
}

const STAGES: { state: ARDState | "finalized"; label: string }[] = [
  { state: "proposed", label: "Proposed" },
  { state: "notice_pending", label: "Notice sent" },
  { state: "in_meeting", label: "In meeting" },
  { state: "finalized", label: "Finalized" },
];

function Timeline({ ardState }: { ardState: ARDState }) {
  // Map current ARD state to which stage we're at and which we're past.
  const order = ["proposed", "notice_pending", "in_meeting", "finalized"];
  const currentIdx = ardState.startsWith("finalized")
    ? 3
    : ardState === "in_meeting" ||
        ardState === "reconciled" ||
        ardState === "recess_pending" ||
        ardState === "adjourned_recording"
      ? 2
      : ardState === "notice_pending"
        ? 1
        : 0;
  void order;

  // For the terminal stage, surface which `finalized.*` substate the
  // machine is in so the operator can see whether the plan is locked,
  // mid-amendment, or freshly signed. The three substates are
  // semantically distinct per §300.324(a)(4) and need to be visible at
  // a glance.
  const finalizedSubLabel =
    ardState === "finalized.locked"
      ? "Locked"
      : ardState === "finalized.amendment_drafting"
        ? "Amendment in progress"
        : ardState === "finalized.amendment_signed"
          ? "Amendment recorded"
          : null;

  return (
    <section className="mb-9">
      <ol
        className="grid grid-cols-4 gap-2 overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {STAGES.map((s, i) => {
          const done = i < currentIdx;
          const current = i === currentIdx;
          const isFinalizedStage = s.state === "finalized";
          return (
            <li
              key={s.label}
              className="px-4 py-4 text-center"
              style={{
                borderRight:
                  i < STAGES.length - 1
                    ? "1px solid var(--shell-hairline)"
                    : "none",
                background: current ? "#fafaff" : "#ffffff",
              }}
            >
              <div
                aria-hidden
                className="mx-auto mb-1 h-2 w-2 rounded-full"
                style={{
                  background: done
                    ? "#1f6b3a"
                    : current
                      ? "var(--shell-accent)"
                      : "var(--shell-hairline)",
                }}
              />
              <div
                className="text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{
                  color: done
                    ? "#1f6b3a"
                    : current
                      ? "var(--shell-accent)"
                      : "var(--shell-muted)",
                }}
              >
                {s.label}
              </div>
              {isFinalizedStage && current && finalizedSubLabel ? (
                <div
                  className="mt-0.5 text-[10px] tracking-tight"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {finalizedSubLabel}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function meetingSubtypeLabel(subtype: string): string {
  switch (subtype) {
    case "annual":
      return "Annual review";
    case "initial":
      return "Initial";
    case "reevaluation":
      return "Reevaluation";
    case "amendment":
      return "Amendment";
    case "manifestation":
      return "Manifestation determination";
    default:
      return subtype.replaceAll("_", " ");
  }
}

function formatLong(at: Date): string {
  return at.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}
