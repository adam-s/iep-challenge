/**
 * calendarPush.ts — meetings plugin's push integration with the
 * calendar plugin.
 *
 * The meetings plugin owns the source-of-truth for meeting state.
 * The calendar plugin owns the date-bound surface where events
 * are scheduled and rendered. This file translates between them:
 * any time a meeting is created, scheduled, advanced, or
 * finalized, we publish (upsert) a corresponding CalendarEvent.
 *
 * Single source plugin id: `plugin-meetings`. The calendar id
 * for each event is `plugin-meetings:<meetingId>` so re-publishing
 * the same meeting always overwrites in place.
 */
import type {
  CalendarApi,
  CalendarEventTone,
  PublishEventInput,
} from "@plugin/plugin-calendar/apiRefs";
import type { MeetingsStore, StoredMeeting, StoredStudent } from "./store.js";
import type { MeetingState, RequiredRole } from "./tables.js";

export const MEETINGS_CALENDAR_SOURCE = "plugin-meetings";

const TONE_BY_STATE: Record<MeetingState, CalendarEventTone> = {
  proposed: "warn",
  notice_pending: "warn",
  in_meeting: "accent",
  reconciled: "accent",
  adjourned_recording: "warn",
  recess_pending: "danger",
  forced_implementation: "danger",
  finalized_locked: "success",
};

const STATE_LABEL: Record<MeetingState, string> = {
  proposed: "Proposed",
  notice_pending: "Notice sent",
  in_meeting: "In meeting",
  reconciled: "Consensus reached",
  adjourned_recording: "Signatures pending",
  recess_pending: "Recess pending",
  forced_implementation: "Forced implementation",
  finalized_locked: "Finalized",
};

/**
 * Build the PublishEventInput for a meeting in its current state.
 * Returns null when the meeting has no plausible calendar
 * timestamp (no scheduledAt, heldAt, or finalizedAt — typically
 * a barely-proposed meeting).
 */
export function meetingToCalendarEvent(deps: {
  meeting: StoredMeeting;
  student: StoredStudent;
  participantPersonIds: readonly string[];
}): PublishEventInput | null {
  const { meeting, student, participantPersonIds } = deps;
  const whenIso =
    meeting.heldAt ?? meeting.scheduledAt ?? meeting.finalizedAt ?? null;
  if (whenIso === null) return null;
  const whenMs = Date.parse(whenIso);
  if (Number.isNaN(whenMs)) return null;
  const endIso =
    meeting.state === "finalized_locked"
      ? null
      : new Date(whenMs + 60 * 60 * 1000).toISOString();

  return {
    sourcePlugin: MEETINGS_CALENDAR_SOURCE,
    sourceId: meeting.id,
    kind: "meeting",
    title: `${student.firstName} ${student.lastName} — IEP meeting`,
    subtitle: STATE_LABEL[meeting.state],
    start: whenIso,
    end: endIso,
    visibility: visibilityForRoles(meeting.requiredRoles),
    attendeePersonIds: participantPersonIds,
    tone: TONE_BY_STATE[meeting.state],
    drillRoute: `/meetings/${meeting.id}`,
  };
}

/** Translate required-role list → persona kinds that should see
 *  this event by default. Augments the attendee-personId list. */
function visibilityForRoles(
  roles: readonly RequiredRole[],
): readonly string[] {
  const kinds = new Set<string>();
  // Case managers always see meetings on their caseload (the
  // calendar's persona filter pulls from CASE_MANAGES edges too,
  // but we add the kind for clarity).
  kinds.add("case_manager");
  for (const r of roles) {
    if (r === "parent") kinds.add("family");
    else if (r === "special_ed_teacher") kinds.add("special_ed_teacher");
    else if (r === "gen_ed_teacher") kinds.add("gen_ed_teacher");
    else if (r === "related_service_provider")
      kinds.add("related_service_provider");
    else if (r === "lea_representative") kinds.add("administrator");
    else if (r === "evaluator") kinds.add("evaluator");
    else if (r === "child") kinds.add("student");
  }
  return Array.from(kinds);
}

/**
 * Publish every meeting in the store as a calendar event PLUS
 * derived-deadline events (annual review, notice due) for
 * meetings whose state warrants them. Called on activation +
 * after any seed reset so the calendar starts in sync with the
 * meetings store.
 */
export function publishAllMeetings(deps: {
  calendar: CalendarApi;
  store: MeetingsStore;
}): { published: number; skipped: number } {
  const { calendar, store } = deps;
  // Wipe meetings-owned events first so deleted/reseeded
  // meetings don't leave stale calendar rows.
  calendar.resetSourcePlugin(MEETINGS_CALENDAR_SOURCE);
  let published = 0;
  let skipped = 0;
  for (const id of store.listMeetingIds()) {
    const meeting = store.getMeeting(id);
    if (meeting === undefined) {
      skipped++;
      continue;
    }
    const student = store.getStudent(meeting.studentId);
    if (student === undefined) {
      skipped++;
      continue;
    }
    const participants = store
      .listParticipants(id)
      .map((p) => p.personId);
    const input = meetingToCalendarEvent({
      meeting,
      student,
      participantPersonIds: participants,
    });
    if (input !== null) {
      calendar.publishEvent(input);
      published++;
    } else {
      skipped++;
    }

    // Cal4: derived deadline events. Each meeting potentially
    // contributes additional events for upcoming obligations
    // tied to its lifecycle.
    const derived = projectDerivedDeadlines({
      meeting,
      student,
      participantPersonIds: participants,
    });
    for (const d of derived) {
      calendar.publishEvent(d);
      published++;
    }
  }
  return { published, skipped };
}

/**
 * Cal4: project derived deadline events from a meeting's
 * lifecycle state. These are events the calendar should surface
 * that AREN'T the meeting itself: the annual-review due date,
 * the triennial reevaluation due date, the 5-day notice-due
 * deadline, etc. Each is its own CalendarEvent so it appears
 * on the right day on the calendar grid.
 */
function projectDerivedDeadlines(deps: {
  meeting: StoredMeeting;
  student: StoredStudent;
  participantPersonIds: readonly string[];
}): readonly PublishEventInput[] {
  const { meeting, student, participantPersonIds } = deps;
  const out: PublishEventInput[] = [];
  const visibility = visibilityForRoles(meeting.requiredRoles);

  // Annual review — for FINALIZED meetings, project finalizedAt
  // + 365 days as the due date. IDEA §300.324(b)(1).
  if (meeting.finalizedAt !== null && meeting.state === "finalized_locked") {
    const finMs = Date.parse(meeting.finalizedAt);
    if (!Number.isNaN(finMs)) {
      const dueMs = finMs + 365 * 24 * 60 * 60 * 1000;
      const dueIso = new Date(dueMs).toISOString();
      const daysUntil = Math.floor((dueMs - Date.now()) / (24 * 60 * 60 * 1000));
      out.push({
        sourcePlugin: MEETINGS_CALENDAR_SOURCE,
        sourceId: `annual-review-${meeting.id}`,
        kind: "annual-review",
        title: `${student.firstName} ${student.lastName} — Annual review due`,
        subtitle: "§300.324(b)(1) annual IEP review",
        start: dueIso,
        end: null, // point-in-time deadline (all-day)
        visibility,
        attendeePersonIds: participantPersonIds,
        tone: daysUntil <= 60 ? "warn" : "neutral",
        drillRoute: `/students/${meeting.studentId}`,
      });
    }
  }

  // Triennial reevaluation — derived from the student's FIE
  // completion date + 3 years. §300.303(b)(2).
  if (student.fieCompletedOn !== null) {
    const fieMs = Date.parse(student.fieCompletedOn);
    if (!Number.isNaN(fieMs)) {
      const dueMs = fieMs + 3 * 365 * 24 * 60 * 60 * 1000;
      const dueIso = new Date(dueMs).toISOString();
      const daysUntil = Math.floor((dueMs - Date.now()) / (24 * 60 * 60 * 1000));
      out.push({
        sourcePlugin: MEETINGS_CALENDAR_SOURCE,
        // Keyed by student, not meeting — each student has ONE
        // triennial regardless of how many meetings they have.
        sourceId: `triennial-${student.id}`,
        kind: "triennial-reeval",
        title: `${student.firstName} ${student.lastName} — Triennial reevaluation`,
        subtitle: "§300.303(b)(2) triennial reeval",
        start: dueIso,
        end: null,
        visibility,
        attendeePersonIds: participantPersonIds,
        tone: daysUntil <= 60 ? "warn" : "neutral",
        drillRoute: `/students/${student.id}`,
      });
    }
  }

  // Notice due — for meetings in `proposed` state with a future
  // scheduledAt, the notice must go out 5 school days before.
  // Surface that deadline on the calendar at scheduledAt - 5d.
  if (meeting.state === "proposed" && meeting.scheduledAt !== null) {
    const schedMs = Date.parse(meeting.scheduledAt);
    if (!Number.isNaN(schedMs)) {
      const dueMs = schedMs - 5 * 24 * 60 * 60 * 1000;
      const dueIso = new Date(dueMs).toISOString();
      const daysUntil = Math.floor((dueMs - Date.now()) / (24 * 60 * 60 * 1000));
      out.push({
        sourcePlugin: MEETINGS_CALENDAR_SOURCE,
        sourceId: `notice-due-${meeting.id}`,
        kind: "notice-due",
        title: `${student.firstName} ${student.lastName} — Send 5-day notice`,
        subtitle: "§300.322 parent notice deadline",
        start: dueIso,
        end: null,
        visibility,
        attendeePersonIds: participantPersonIds,
        tone: daysUntil <= 0 ? "danger" : daysUntil <= 3 ? "warn" : "accent",
        drillRoute: `/meetings/${meeting.id}`,
      });
    }
  }

  return out;
}

/**
 * Publish (or update) a single meeting's calendar event.
 * Lighter than the full-sweep variant — called from server
 * actions after a state transition lands so the calendar reflects
 * the latest state without a full republish.
 */
export function publishOneMeeting(deps: {
  calendar: CalendarApi;
  store: MeetingsStore;
  meetingId: string;
}): void {
  const { calendar, store, meetingId } = deps;
  const meeting = store.getMeeting(meetingId);
  if (meeting === undefined) return;
  const student = store.getStudent(meeting.studentId);
  if (student === undefined) return;
  const participants = store
    .listParticipants(meetingId)
    .map((p) => p.personId);
  const input = meetingToCalendarEvent({
    meeting,
    student,
    participantPersonIds: participants,
  });
  if (input === null) return;
  calendar.publishEvent(input);
}
