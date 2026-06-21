/**
 * /meetings — persona-aware ARD dashboard (iter 79o rewrite).
 *
 * Server shell: resolves the persona, scopes the meeting set, builds
 * a flat row list with next-gate countdowns + bucket assignment, then
 * hands off to <MeetingsWorkspace> (client) for the interactive
 * ListWorkspace composition.
 *
 * Composition matches /admin/{staff,students,assignments} and /today:
 * ViewsTabs + WorkspaceTitleBar + InnerTabs + 3-column body. Per-page
 * chrome is gone; every primitive ships from @plugin/ui.
 *
 * Persona scoping unchanged:
 *   case_manager       → meetings they CASE_MANAGE
 *   gen_ed / sped / RSP → meetings for students they TEACH
 *   student            → their own meetings (self-advocacy)
 *   administrator/auditor → universal visibility
 *   others             → empty state
 */
import type { ReactNode } from "react";
import { identityApiRef } from "@plugin/core";
import type { PageRenderContext } from "@plugin/ui";
import { meetingsApiRef, type MeetingSummary } from "../apiRefs.js";
import { getMeetingsStore } from "../store.js";
import {
  MeetingsWorkspace,
  type MeetingRow,
  type MeetingDayEvent,
} from "./MeetingsWorkspace.js";

const MS_PER_DAY = 86_400_000;

function nextGate(
  m: MeetingSummary,
  asOf: Date,
): {
  label: string;
  daysToNextGate: number | null;
  bucket: MeetingRow["bucket"];
} {
  const asOfMs = asOf.getTime();
  if (m.finalizedAt !== null) {
    const days = Math.round(
      (Date.parse(m.finalizedAt) - asOfMs) / MS_PER_DAY,
    );
    return { label: "Finalized", daysToNextGate: days, bucket: "done" };
  }
  const noticeAt = m.noticeSentAt ?? m.noticeWaiverSignedAt;
  if (noticeAt === null && m.state === "proposed") {
    return { label: "Send notice", daysToNextGate: null, bucket: "later" };
  }
  if (noticeAt === null) {
    return {
      label: "Notice overdue",
      daysToNextGate: -1,
      bucket: "this-week",
    };
  }
  if (m.heldAt === null && m.scheduledAt !== null) {
    const scheduledMs = Date.parse(m.scheduledAt);
    if (!Number.isNaN(scheduledMs)) {
      const days = Math.round((scheduledMs - asOfMs) / MS_PER_DAY);
      return {
        label:
          days < 0
            ? "Convene overdue"
            : days === 0
              ? "Convene today"
              : "Convene",
        daysToNextGate: days,
        bucket: days <= 7 ? "this-week" : "later",
      };
    }
  }
  if (m.heldAt === null) {
    return {
      label: "Schedule convene",
      daysToNextGate: null,
      bucket: "later",
    };
  }
  if (m.state === "in_meeting" || m.state === "reconciled") {
    return { label: "Adjourn meeting", daysToNextGate: 0, bucket: "this-week" };
  }
  if (
    m.state === "adjourned_recording" ||
    m.state === "forced_implementation"
  ) {
    return {
      label: "Sign + finalize",
      daysToNextGate: 0,
      bucket: "this-week",
    };
  }
  return { label: "—", daysToNextGate: null, bucket: "later" };
}

interface PersonaScope {
  readonly meetingIds: readonly string[];
  readonly scopeDescription: string;
}

function scopeFor(
  persona: { id: string; kind: string },
  api: {
    listForCaseManager(id: string): readonly string[];
    listForTeacher(id: string): readonly string[];
    listForStudentPersona(id: string): readonly string[];
    listMeetingIds(): readonly string[];
  },
): PersonaScope | null {
  if (persona.kind === "case_manager") {
    return {
      meetingIds: api.listForCaseManager(persona.id),
      scopeDescription:
        "Your caseload — meetings whose student you case-manage",
    };
  }
  if (
    persona.kind === "gen_ed_teacher" ||
    persona.kind === "special_ed_teacher" ||
    persona.kind === "related_service_provider"
  ) {
    return {
      meetingIds: api.listForTeacher(persona.id),
      scopeDescription:
        persona.kind === "gen_ed_teacher"
          ? "Your students — meetings for the children you teach in the gen-ed setting"
          : persona.kind === "special_ed_teacher"
            ? "Your students — meetings for the children on your sped roster"
            : "Your students — meetings for the children whose services you provide",
    };
  }
  if (persona.kind === "student") {
    return {
      meetingIds: api.listForStudentPersona(persona.id),
      scopeDescription:
        "Meetings about you — what the team has scheduled, decided, and recorded",
    };
  }
  if (persona.kind === "administrator" || persona.kind === "auditor") {
    return {
      meetingIds: api.listMeetingIds(),
      scopeDescription: `Every ARD meeting in the system (${persona.kind} — universal visibility)`,
    };
  }
  return null;
}

function buildDayEvents(
  rows: readonly MeetingRow[],
  asOf: Date,
): readonly MeetingDayEvent[] {
  const dayStart = new Date(asOf);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(asOf);
  dayEnd.setHours(23, 59, 59, 999);
  const events: MeetingDayEvent[] = [];
  for (const row of rows) {
    if (row.scheduledAt === null) continue;
    const sched = Date.parse(row.scheduledAt);
    if (Number.isNaN(sched)) continue;
    if (sched < dayStart.getTime() || sched > dayEnd.getTime()) continue;
    const tone: MeetingDayEvent["tone"] =
      row.bucket === "done"
        ? "success"
        : row.daysToNextGate !== null && row.daysToNextGate < 0
          ? "danger"
          : "accent";
    events.push({
      id: row.meetingId,
      href: `/meetings/${row.meetingId}`,
      startAt: row.scheduledAt,
      durationMinutes: 60,
      title: `${row.studentDisplayName ?? row.studentId} — ARD`,
      subtitle: row.state.replace(/_/g, " "),
      tone,
    });
  }
  events.sort((a, b) => a.startAt.localeCompare(b.startAt));
  return events;
}

export async function MeetingsListPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const api = await ctx.getApi(meetingsApiRef);
  const identity = await ctx.getApi(identityApiRef);
  const store = getMeetingsStore();
  const persona = await identity.getActivePersona();
  const asOf = new Date();

  if (persona === undefined || persona === null) {
    return (
      <MeetingsWorkspace
        rows={[]}
        dayEvents={[]}
        scopeDescription="Sign in to see your meetings."
        signInPrompt
      />
    );
  }

  const scope = scopeFor(persona, api);
  if (scope === null) {
    return (
      <MeetingsWorkspace
        rows={[]}
        dayEvents={[]}
        scopeDescription={`The /meetings dashboard for ${persona.kind} is on the roadmap.`}
        viewerKind={persona.kind}
      />
    );
  }

  const rows: MeetingRow[] = scope.meetingIds
    .map((id): MeetingRow | null => {
      const m = api.getMeeting(id);
      if (m === undefined) return null;
      const s = store.getStudent(m.studentId);
      const studentName =
        s !== undefined ? `${s.firstName} ${s.lastName}` : null;
      const { label, daysToNextGate, bucket } = nextGate(m, asOf);
      return {
        meetingId: m.id,
        studentId: m.studentId,
        studentDisplayName: studentName,
        state: m.state,
        scheduledAt: m.scheduledAt,
        createdAt: m.createdAt,
        nextGateLabel: label,
        daysToNextGate,
        bucket,
      };
    })
    .filter((r): r is MeetingRow => r !== null);

  return (
    <MeetingsWorkspace
      rows={rows}
      dayEvents={buildDayEvents(rows, asOf)}
      scopeDescription={scope.scopeDescription}
    />
  );
}
