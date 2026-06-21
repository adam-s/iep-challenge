import type { ReactNode } from "react";
import { identityApiRef } from "@plugin/core";
import { notFound } from "@plugin/runtime";
import {
  Badge,
  DetailWorkspace,
  Link,
  WidgetCard,
  WidgetStatRow,
  type PageRenderContext,
} from "@plugin/ui";
import { MeetingStateChip } from "../components/MeetingStateChip.js";
import { meetingsApiRef } from "../apiRefs.js";
import { getMeetingsStore } from "../store.js";
import {
  MeetingDetailClient,
  type MeetingDrawerData,
} from "../components/MeetingDetailClient.js";
import { buildMeetingStateTree } from "../components/buildMeetingStateTree.js";
import type { RequiredRole } from "../tables.js";
import type { SignatureRow } from "./SignaturesSection.js";
import type { ConsentRow } from "./ConsentSection.js";

/**
 * /meetings/:meetingId — state-chart-led meeting detail (UX2 rebuild).
 *
 * The state chart is the FRONT door. There is no tab strip. Each
 * chart row, when clicked, opens a side drawer with the row's
 * artifact detail + action affordances + message-the-actor
 * connections. The chart is what the case manager scans; the
 * drawer is where they act.
 *
 * Auxiliary rooms ("at-a-glance" stats, attendance roll-up) live
 * in the right rail. No competing primary surface.
 *
 * Legacy routes /conversation, /compliance, /audit, /state are
 * still bound — direct URLs work and the drawer's history links
 * land on them — but they're no longer the navigation primary.
 */

const REQUIRED_PWN_FIELDS = [
  {
    id: "nature",
    label: "Nature of the action",
    placeholder: "What the district is proposing or refusing",
  },
  {
    id: "rationale",
    label: "Rationale",
    placeholder: "Why this action is appropriate",
  },
  {
    id: "options_considered",
    label: "Other options considered",
    placeholder: "Alternatives + why each was rejected",
  },
];

const ROLE_LABELS: Record<RequiredRole, string> = {
  parent: "Parent / guardian",
  lea_representative: "LEA representative",
  special_ed_teacher: "Special ed teacher",
  gen_ed_teacher: "Gen-ed teacher",
  related_service_provider: "Related service provider",
  evaluator: "Evaluator",
  interpreter: "Interpreter",
  transition_designee: "Transition designee",
  advocate: "Advocate",
  part_c_coordinator: "Part C coordinator",
  child: "Student",
  other: "Other",
};

const VIEWER_KIND_TO_ROLE: Record<string, RequiredRole> = {
  family: "parent",
  special_ed_teacher: "special_ed_teacher",
  gen_ed_teacher: "gen_ed_teacher",
  administrator: "lea_representative",
  evaluator: "evaluator",
  related_service_provider: "related_service_provider",
  student: "child",
};

export async function MeetingDetailPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const meetingId = ctx.params["meetingId"];
  if (meetingId === undefined) notFound();
  const api = await ctx.getApi(meetingsApiRef);
  const identity = await ctx.getApi(identityApiRef);
  const meeting = api.getMeeting(meetingId);
  if (meeting === undefined) notFound();
  const store = getMeetingsStore();
  const storedMeeting = store.getMeeting(meetingId);
  const student = store.getStudent(meeting.studentId);
  const studentName =
    student !== undefined
      ? `${student.firstName} ${student.lastName}`
      : meeting.studentId;
  const directory = await identity.listAvailablePersonas();
  const persona = await identity.getActivePersona();
  const displayNameOf = (id: string): string =>
    directory.find((p) => p.id === id)?.displayName ?? id;
  const nameByPersonId: Record<string, string> = Object.fromEntries(
    directory.map((p) => [p.id, p.displayName]),
  );

  const viewerKind = persona?.kind ?? "anonymous";
  const isParent = viewerKind === "family";
  const isCaseManager = viewerKind === "case_manager";

  // ── State chart nodes ────────────────────────────────────────
  const viewerForTree: { kind: string; id: string } | null =
    persona !== null && persona !== undefined
      ? { kind: persona.kind, id: persona.id }
      : null;
  const nameOfForTree = (id: string | null): string => {
    if (id === null) return "System";
    return nameByPersonId[id] ?? id;
  };
  const nodes = await buildMeetingStateTree(meetingId, {
    api,
    store,
    nameOf: nameOfForTree,
    viewer: viewerForTree,
  });

  // ── Drawer data: pre-fetch artifact rows so row clicks don't
  //    need a network round-trip ─────────────────────────────────
  const pwnRows = store.listPwns(meetingId);
  const pwns = await Promise.all(
    pwnRows.map(async (p) => {
      const snap = await store.pwnSnapshots.get(p.id);
      const value = (snap as { value?: unknown } | undefined)?.value;
      const status: "draft" | "sent" | "acknowledged" =
        value === "sent"
          ? "sent"
          : value === "acknowledged"
            ? "acknowledged"
            : "draft";
      const fieldsJson =
        (p as unknown as { fields?: Record<string, string> | null }).fields ??
        null;
      return {
        id: p.id,
        createdBy: p.createdBy,
        createdAt: p.createdAt,
        status,
        fields: fieldsJson ?? {},
        autoDrafted: p.createdBy === "meetings-bridge",
      };
    }),
  );

  const consentRows = api.listConsentsForStudent(meeting.studentId);
  const consents: ConsentRow[] = await Promise.all(
    consentRows.map(async (c) => {
      const snap = await store.consentSnapshots.get(c.id);
      const value = (snap as { value?: unknown } | undefined)?.value;
      const status: ConsentRow["status"] =
        value === "granted"
          ? "granted"
          : value === "denied"
            ? "denied"
            : value === "revoked"
              ? "revoked"
              : "pending";
      return {
        id: c.id,
        type: c.type,
        createdAt: c.createdAt,
        status,
      };
    }),
  );

  const safeguardsRows = store.listSafeguards(meetingId);
  const safeguards = await Promise.all(
    safeguardsRows.map(async (s) => {
      const snap = await store.safeguardsSnapshots.get(s.id);
      const value = (snap as { value?: unknown } | undefined)?.value;
      const status: "presented" | "acknowledged" =
        value === "acknowledged" ? "acknowledged" : "presented";
      return {
        id: s.id,
        createdAt: s.createdAt,
        status,
      };
    }),
  );

  const participants = store.listParticipants(meetingId);
  const requiredRoles = storedMeeting?.requiredRoles ?? [];
  const signatureRows: SignatureRow[] = requiredRoles.map((role) => {
    const participant = participants.find((p) => p.requiredRole === role);
    const status: SignatureRow["status"] =
      participant?.signatureAt !== undefined &&
      participant?.signatureAt !== null
        ? "signed"
        : "awaiting";
    return {
      role,
      roleLabel: ROLE_LABELS[role] ?? role,
      personId: participant?.personId ?? null,
      displayName:
        participant !== undefined ? displayNameOf(participant.personId) : null,
      status,
      signatureAt:
        participant?.signatureAt !== undefined &&
        participant.signatureAt !== null
          ? participant.signatureAt
          : null,
      agreement: participant?.agreement ?? null,
    };
  });
  const allSigned =
    signatureRows.length > 0 &&
    signatureRows.every((r) => r.status === "signed");

  const cmList = api.listCaseManagersForStudent(meeting.studentId);
  const caseManagerPersonId = cmList[0]?.personId ?? null;

  const drawerData: MeetingDrawerData = {
    meetingId,
    studentId: meeting.studentId,
    studentName,
    pwns,
    consents,
    safeguards,
    signatures: signatureRows,
    requiredPwnFields: REQUIRED_PWN_FIELDS,
    isCaseManager,
    isParent,
    viewerKind,
    viewerPersonId: persona?.id ?? null,
    viewerPersonaRole: VIEWER_KIND_TO_ROLE[viewerKind] ?? null,
    canAdjourn: isCaseManager && allSigned,
    nameByPersonId,
    caseManagerPersonId,
  };

  // ── Right-rail stats ─────────────────────────────────────────
  const attendedCount = participants.filter(
    (p) => p.attendedAt !== null,
  ).length;
  const signedCount = signatureRows.filter((r) => r.status === "signed").length;

  return (
    <DetailWorkspace
      titleBar={{
        icon: "📋",
        title: isParent
          ? `IEP meeting — ${studentName}`
          : `IEP meeting — ${studentName}`,
        meta: (
          <>
            <span>
              {meeting.scheduledAt !== null
                ? new Date(meeting.scheduledAt).toLocaleString(undefined, {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : "Time not set"}
            </span>
            <MeetingStateChip state={meeting.state} />
            <Badge tone="neutral" appearance="subtle" size="md">
              {String(signedCount)} of {String(requiredRoles.length)} signed
            </Badge>
          </>
        ),
        actions: (
          <Link
            href={`/students/${meeting.studentId}`}
            className="text-accent"
          >
            ← {studentName}
          </Link>
        ),
      }}
      innerTabs={{ tabs: [], activeId: "" }}
      center={
        <section
          data-state-chart-front-door="true"
          className="flex flex-col gap-3"
        >
          <header className="flex items-baseline justify-between">
            <h2 className="text-label uppercase tracking-eyebrow font-semibold text-muted">
              Meeting state
              <span className="ml-2 text-subtle font-normal normal-case tracking-normal">
                Click any row for details, actions, and connections
              </span>
            </h2>
            <Link
              href={`/meetings/${meetingId}/audit`}
              className="text-meta text-accent"
            >
              Full activity log →
            </Link>
          </header>
          <MeetingDetailClient nodes={nodes} drawerData={drawerData} />
        </section>
      }
      right={
        <>
          <WidgetCard title="At a glance">
            <ul className="flex flex-col gap-2">
              <WidgetStatRow
                label="Participants"
                value={String(participants.length)}
              />
              <WidgetStatRow
                label="Attended"
                value={String(attendedCount)}
              />
              <WidgetStatRow
                label="Signed"
                value={`${String(signedCount)} of ${String(requiredRoles.length)}`}
              />
              <WidgetStatRow
                label="PWNs drafted"
                value={String(pwns.length)}
              />
              <WidgetStatRow
                label="Consents"
                value={String(consents.length)}
              />
            </ul>
          </WidgetCard>
          <WidgetCard title="Connections" subtitle="Common destinations">
            <ul className="flex flex-col gap-1.5">
              <li>
                <Link
                  href={`/students/${meeting.studentId}`}
                  className="text-meta font-medium text-accent"
                >
                  ← {studentName}'s record
                </Link>
              </li>
              <li>
                <Link
                  href={`/students/${meeting.studentId}?tab=timeline`}
                  className="text-meta font-medium text-accent"
                >
                  Lifetime timeline →
                </Link>
              </li>
              <li>
                <Link
                  href={`/students/${meeting.studentId}?tab=documents`}
                  className="text-meta font-medium text-accent"
                >
                  Document register →
                </Link>
              </li>
            </ul>
          </WidgetCard>
        </>
      }
    />
  );
}
