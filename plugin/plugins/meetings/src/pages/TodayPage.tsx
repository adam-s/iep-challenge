/**
 * /today — persona-aware "today" landing (iter 79n rewrite).
 *
 * Server shell: resolves persona, scopes the student set, computes
 * each student's headline + tone, builds today's day-timeline events,
 * then hands a flat row list off to <TodayWorkspace> (client) for
 * the interactive ListWorkspace composition.
 *
 * The composition matches the iter-78c admin pages
 * (/admin/people, /admin/students): saved-view
 * tabs + workspace title bar + inner table/cards/calendar tabs +
 * facet rail on the left + DataTable/PersonRow/DayTimeline in the
 * center + WidgetCard stack on the right. Every primitive ships
 * from @plugin/ui — no per-page chrome.
 *
 * Persona-driven row builders (case_manager / family / teacher /
 * student / administrator) are unchanged from iter 49 / 79l; the
 * workspace just takes the resulting rows + scope label and renders.
 */
import type { ReactNode } from "react";
import { identityApiRef } from "@plugin/core";
import type { PageRenderContext } from "@plugin/ui";
import { calendarApiRef } from "@plugin/plugin-calendar/apiRefs";
import { meetingsApiRef, type MeetingSummary } from "../apiRefs.js";
import { getMeetingsStore, type StoredStudent } from "../store.js";
import {
  TodayWorkspace,
  type TodayRow,
  type TodayDayEvent,
  type UpcomingEvent,
} from "./TodayWorkspace.js";

const MS_PER_DAY = 86_400_000;

type Tone = "overdue" | "due" | "calm";

interface RowBuild {
  readonly headline: string;
  readonly headlineTone: Tone;
  readonly nextStep: string | null;
}

function nextActionForCaseManager(
  meetings: readonly MeetingSummary[],
  now: number,
): RowBuild {
  if (meetings.length === 0) {
    return {
      headline: "No meetings on the calendar",
      headlineTone: "calm",
      nextStep: "Create the next ARD",
    };
  }
  const ranked = [...meetings]
    .filter((m) => m.finalizedAt === null)
    .sort((a, b) => {
      const am =
        a.scheduledAt !== null ? Date.parse(a.scheduledAt) : Infinity;
      const bm =
        b.scheduledAt !== null ? Date.parse(b.scheduledAt) : Infinity;
      return am - bm;
    });
  const active = ranked[0];
  if (active === undefined) {
    const finalized = meetings.find((m) => m.finalizedAt !== null);
    return {
      headline:
        finalized !== undefined ? "All ARDs finalized" : "No active meetings",
      headlineTone: "calm",
      nextStep: null,
    };
  }
  const noticeAt = active.noticeSentAt ?? active.noticeWaiverSignedAt;
  const scheduledMs =
    active.scheduledAt !== null ? Date.parse(active.scheduledAt) : Number.NaN;
  const scheduledInPast =
    !Number.isNaN(scheduledMs) && scheduledMs < now;
  if (noticeAt === null && scheduledInPast) {
    const days = Math.floor((now - scheduledMs) / MS_PER_DAY);
    return {
      headline: `Notice overdue · ${String(days)}d`,
      headlineTone: "overdue",
      nextStep: "Send the 5-day notice",
    };
  }
  if (noticeAt === null) {
    return {
      headline: "Proposed — notice not sent",
      headlineTone: "due",
      nextStep: "Send the 5-day notice",
    };
  }
  if (active.heldAt === null && scheduledInPast) {
    return {
      headline: "Convene overdue",
      headlineTone: "overdue",
      nextStep: "Open the meeting and record attendance",
    };
  }
  if (active.heldAt === null && !Number.isNaN(scheduledMs)) {
    const days = Math.round((scheduledMs - now) / MS_PER_DAY);
    const label =
      days === 0
        ? "today"
        : days === 1
          ? "tomorrow"
          : `in ${String(days)}d`;
    return {
      headline: `Convene ${label}`,
      headlineTone: days <= 2 ? "due" : "calm",
      nextStep: "Confirm attendance + agenda",
    };
  }
  if (active.state === "in_meeting" || active.state === "reconciled") {
    return {
      headline: "In meeting · awaiting consensus",
      headlineTone: "due",
      nextStep: "Record decisions; reach consensus when aligned",
    };
  }
  if (
    active.state === "adjourned_recording" ||
    active.state === "forced_implementation"
  ) {
    return {
      headline: "Awaiting signatures",
      headlineTone: "due",
      nextStep: "Collect role signatures + adjourn",
    };
  }
  return {
    headline: `State: ${active.state.replace(/_/g, " ")}`,
    headlineTone: "calm",
    nextStep: null,
  };
}

function nextActionForFamily(meetings: readonly MeetingSummary[]): RowBuild {
  const upcoming = meetings.find(
    (m) => m.heldAt === null && m.finalizedAt === null,
  );
  if (upcoming !== undefined) {
    return {
      headline:
        upcoming.scheduledAt !== null
          ? `ARD scheduled ${new Date(upcoming.scheduledAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
          : "ARD being scheduled",
      headlineTone: "due",
      nextStep: "Confirm you'll attend",
    };
  }
  const adjourned = meetings.find(
    (m) => m.state === "adjourned_recording",
  );
  if (adjourned !== undefined) {
    return {
      headline: "Notice ready for your review",
      headlineTone: "due",
      nextStep: "Open + acknowledge the PWN",
    };
  }
  return { headline: "No action needed", headlineTone: "calm", nextStep: null };
}

function nextActionForTeacher(
  meetings: readonly MeetingSummary[],
  now: number,
): RowBuild {
  const upcoming = meetings
    .filter(
      (m) =>
        m.heldAt === null &&
        m.finalizedAt === null &&
        m.scheduledAt !== null,
    )
    .sort(
      (a, b) =>
        Date.parse(a.scheduledAt ?? "") - Date.parse(b.scheduledAt ?? ""),
    )[0];
  if (upcoming !== undefined && upcoming.scheduledAt !== null) {
    const ms = Date.parse(upcoming.scheduledAt);
    const days = Math.round((ms - now) / MS_PER_DAY);
    const label =
      days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${String(days)}d`;
    return {
      headline: `IEP meeting ${label}`,
      headlineTone: days <= 2 ? "due" : "calm",
      nextStep: "Block your calendar",
    };
  }
  return {
    headline: "No upcoming meetings",
    headlineTone: "calm",
    nextStep: null,
  };
}

function nextActionForAdmin(
  meetings: readonly MeetingSummary[],
  now: number,
): RowBuild {
  let atRisk = 0;
  for (const m of meetings) {
    if (m.finalizedAt !== null) continue;
    const noticeAt = m.noticeSentAt ?? m.noticeWaiverSignedAt;
    const scheduledMs =
      m.scheduledAt !== null ? Date.parse(m.scheduledAt) : Number.NaN;
    const scheduledInPast =
      !Number.isNaN(scheduledMs) && scheduledMs < now;
    if (
      (noticeAt === null && scheduledInPast) ||
      (m.heldAt === null && scheduledInPast) ||
      m.state === "adjourned_recording"
    ) {
      atRisk++;
    }
  }
  if (atRisk > 0) {
    return {
      headline: `${String(atRisk)} clock${atRisk === 1 ? "" : "s"} at risk`,
      headlineTone: "overdue",
      nextStep: "Open the meeting to see why",
    };
  }
  return {
    headline: `${String(meetings.length)} active meeting${meetings.length === 1 ? "" : "s"}`,
    headlineTone: "calm",
    nextStep: null,
  };
}

interface PersonaScope {
  readonly studentIds: readonly string[];
  readonly title: string;
  readonly lede: string;
  readonly action: (meetings: readonly MeetingSummary[]) => RowBuild;
}

function scopeFor(
  persona: { id: string; kind: string; displayName: string },
  store: ReturnType<typeof getMeetingsStore>,
  now: number,
): PersonaScope | null {
  const firstName = persona.displayName.split(" ")[0];
  if (persona.kind === "case_manager") {
    return {
      studentIds: store.listStudentIdsCaseManagedBy(persona.id),
      title: `Good morning, ${firstName}`,
      lede:
        "Your caseload — where each child is in their IEP lifecycle today.",
      action: (m) => nextActionForCaseManager(m, now),
    };
  }
  if (persona.kind === "family") {
    return {
      studentIds: store.listStudentIdsParentedBy(persona.id),
      title: `Hi, ${firstName}`,
      lede: "Your children's IEP activity. What needs your attention is at the top.",
      action: (m) => nextActionForFamily(m),
    };
  }
  if (
    persona.kind === "gen_ed_teacher" ||
    persona.kind === "special_ed_teacher" ||
    persona.kind === "related_service_provider"
  ) {
    return {
      studentIds: Array.from(
        new Set([
          ...store.listStudentIdsTaughtBy(persona.id),
          ...store.listStudentIdsCaseManagedBy(persona.id),
        ]),
      ),
      title: `Your students, ${firstName}`,
      lede: "The children you support + the meetings you're invited to.",
      action: (m) => nextActionForTeacher(m, now),
    };
  }
  if (persona.kind === "student") {
    const own = store.getStudentIdForStudentPersona(persona.id);
    return {
      studentIds: own !== undefined ? [own] : [],
      title: "Your IEP",
      lede: "The decisions the team is making about your education.",
      action: (m) => nextActionForFamily(m),
    };
  }
  if (persona.kind === "administrator" || persona.kind === "auditor") {
    return {
      studentIds: store.listStudentIds(),
      title: "Today",
      lede:
        persona.kind === "administrator"
          ? "Every student in the building. Anything at risk surfaces at the top."
          : "Every student in the building. Read-only audit view.",
      action: (m) => nextActionForAdmin(m, now),
    };
  }
  return null;
}

function buildRow(
  student: StoredStudent,
  meetings: readonly MeetingSummary[],
  build: RowBuild,
): TodayRow {
  const nextMeetingId = meetings.find((m) => m.finalizedAt === null)?.id ??
    meetings[0]?.id ??
    null;
  return {
    studentId: student.id,
    firstName: student.firstName,
    lastName: student.lastName,
    grade: student.grade,
    homeLanguage: student.homeLanguage,
    meetingCount: meetings.length,
    headline: build.headline,
    headlineTone: build.headlineTone,
    nextStep: build.nextStep,
    nextMeetingId,
  };
}

function buildDayEvents(
  rows: readonly TodayRow[],
  studentsMeetings: ReadonlyMap<string, readonly MeetingSummary[]>,
  now: number,
): readonly TodayDayEvent[] {
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(now);
  dayEnd.setHours(23, 59, 59, 999);
  const events: TodayDayEvent[] = [];
  for (const row of rows) {
    const meetings = studentsMeetings.get(row.studentId) ?? [];
    for (const m of meetings) {
      if (m.scheduledAt === null) continue;
      const sched = Date.parse(m.scheduledAt);
      if (Number.isNaN(sched)) continue;
      if (sched < dayStart.getTime() || sched > dayEnd.getTime()) continue;
      const noticeAt = m.noticeSentAt ?? m.noticeWaiverSignedAt;
      const scheduledInPast = sched < now;
      const tone: TodayDayEvent["tone"] =
        m.heldAt !== null
          ? "success"
          : (noticeAt === null && scheduledInPast) ||
              (m.heldAt === null && scheduledInPast)
            ? "danger"
            : "accent";
      events.push({
        id: m.id,
        href: `/meetings/${m.id}`,
        startAt: m.scheduledAt,
        durationMinutes: 60,
        title: `${row.firstName} ${row.lastName} — ARD`,
        subtitle: m.state.replace(/_/g, " "),
        tone,
      });
    }
  }
  events.sort((a, b) => a.startAt.localeCompare(b.startAt));
  return events;
}

export async function TodayPage(ctx: PageRenderContext): Promise<ReactNode> {
  const identity = await ctx.getApi(identityApiRef);
  const api = await ctx.getApi(meetingsApiRef);
  const store = getMeetingsStore();
  const persona = await identity.getActivePersona();
  const now = Date.now();

  if (persona === undefined || persona === null) {
    return (
      <TodayWorkspace
        title="Today"
        lede="Sign in to see your students."
        rows={[]}
        dayEvents={[]}
        signInPrompt
      />
    );
  }

  const scope = scopeFor(persona, store, now);
  if (scope === null) {
    return (
      <TodayWorkspace
        title="Today"
        lede={`No student relationships seeded for ${persona.kind} yet.`}
        rows={[]}
        dayEvents={[]}
      />
    );
  }

  const studentsMeetings = new Map<string, MeetingSummary[]>();
  const rows: TodayRow[] = [];
  for (const id of scope.studentIds) {
    const student = store.getStudent(id);
    if (student === undefined) continue;
    const meetingIds = api.listForStudent(id);
    const meetings: MeetingSummary[] = [];
    for (const mid of meetingIds) {
      const m = api.getMeeting(mid);
      if (m !== undefined) meetings.push(m);
    }
    studentsMeetings.set(id, meetings);
    rows.push(buildRow(student, meetings, scope.action(meetings)));
  }

  const dayEvents = buildDayEvents(rows, studentsMeetings, now);

  // Cal7: pull the persona's next 3 calendar events (14-day
  // window) for the "What's coming up" widget on the right rail.
  // The widget is purely informational — clicking a row drills
  // into the event's detail page (its drillRoute).
  let upcomingEvents: readonly UpcomingEvent[] = [];
  try {
    const calendar = await ctx.getApi(calendarApiRef);
    const fromIso = new Date(now).toISOString();
    const toIso = new Date(now + 14 * MS_PER_DAY).toISOString();
    const evts = calendar.listEvents({
      personaId: persona.id,
      personaKind: persona.kind,
      from: fromIso,
      to: toIso,
    });
    upcomingEvents = evts.slice(0, 3).map((e) => ({
      id: e.id,
      startIso: e.start,
      title: e.title,
      kind: e.kind,
      drillRoute: e.drillRoute,
    }));
  } catch {
    // calendar plugin not registered → silently omit the widget.
    upcomingEvents = [];
  }

  return (
    <TodayWorkspace
      title={scope.title}
      lede={scope.lede}
      rows={rows}
      dayEvents={dayEvents}
      upcomingEvents={upcomingEvents}
    />
  );
}
