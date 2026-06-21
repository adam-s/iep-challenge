/**
 * Records-request workflow — ADR-0008 + OBL-047.
 *
 * 34 CFR §300.613(a): LEA must respond to a parent records request "without
 * unnecessary delay" and at most 45 days, BUT must also produce records
 * BEFORE any IEP meeting (or due-process hearing) scheduled in the interim.
 * The operative deadline is the MIN of those two — this module computes it.
 *
 * Critical sequencing:
 *   - When a new request arrives → compute 45-day deadline + check pending
 *     meetings → tighten if needed
 *   - When an ARD is scheduled → re-evaluate every pending request for that
 *     student and tighten any whose deadline is post-meeting
 */

const MS_PER_DAY = 86_400_000;

export interface RecordsRequest {
  id: string;
  studentId: string;
  requestedAt: string; // ISO date
  status: "received" | "producing" | "delivered" | "explanation_provided" | "closed";
  /** Computed: min(requestedAt+45 days, next ARD - 1 day). */
  responseDueAt?: string;
}

export interface ScheduledMeeting {
  id: string;
  studentId: string;
  scheduledAt: string; // ISO date
}

/** Compute the operative deadline given the request + any meetings scheduled. */
export function computeRecordsDeadline(args: {
  requestedAt: Date;
  upcomingMeetings: ScheduledMeeting[];
  studentId: string;
}): { deadline: Date; basis: "45_calendar_days" | "before_next_meeting" } {
  const fortyFiveDayDeadline = new Date(args.requestedAt.getTime() + 45 * MS_PER_DAY);
  const upcoming = args.upcomingMeetings
    .filter((m) => m.studentId === args.studentId)
    .map((m) => new Date(m.scheduledAt))
    .filter((d) => d.getTime() > args.requestedAt.getTime())
    .sort((a, b) => a.getTime() - b.getTime());
  const nextMeeting = upcoming[0];
  if (!nextMeeting) {
    return { deadline: fortyFiveDayDeadline, basis: "45_calendar_days" };
  }
  // "before any meeting" — set deadline to start-of-day of the meeting date,
  // i.e. last opportunity to produce is the meeting morning.
  const beforeMeeting = new Date(nextMeeting.getTime() - MS_PER_DAY);
  if (beforeMeeting.getTime() < fortyFiveDayDeadline.getTime()) {
    return { deadline: beforeMeeting, basis: "before_next_meeting" };
  }
  return { deadline: fortyFiveDayDeadline, basis: "45_calendar_days" };
}

/**
 * On ARD scheduling, re-tighten every open request for that student whose
 * deadline is after the meeting. Returns the new responseDueAt per request.
 */
export function tightenRequestsForScheduledMeeting(args: {
  requests: RecordsRequest[];
  meeting: ScheduledMeeting;
}): Array<{ id: string; newDueAt: Date; reason: string }> {
  const meetingDate = new Date(args.meeting.scheduledAt);
  const beforeMeeting = new Date(meetingDate.getTime() - MS_PER_DAY);
  const changes: Array<{ id: string; newDueAt: Date; reason: string }> = [];
  for (const r of args.requests) {
    if (r.studentId !== args.meeting.studentId) continue;
    if (r.status === "delivered" || r.status === "closed") continue;
    const currentDue = r.responseDueAt ? new Date(r.responseDueAt) : null;
    if (!currentDue || currentDue.getTime() > beforeMeeting.getTime()) {
      changes.push({
        id: r.id,
        newDueAt: beforeMeeting,
        reason: `ARD scheduled for ${args.meeting.scheduledAt}; records due before meeting per §300.613(a)`,
      });
    }
  }
  return changes;
}
