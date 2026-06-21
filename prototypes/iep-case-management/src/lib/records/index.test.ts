import { describe, expect, it } from "vitest";
import {
  computeRecordsDeadline,
  type RecordsRequest,
  tightenRequestsForScheduledMeeting,
} from "./index";

const STUDENT = "s-1";

describe("computeRecordsDeadline", () => {
  it("defaults to 45 calendar days with no upcoming meetings", () => {
    const r = computeRecordsDeadline({
      requestedAt: new Date("2026-01-01"),
      upcomingMeetings: [],
      studentId: STUDENT,
    });
    expect(r.basis).toBe("45_calendar_days");
    expect(r.deadline.toISOString().slice(0, 10)).toBe("2026-02-15");
  });

  it("tightens deadline when an ARD is scheduled within 45 days", () => {
    const r = computeRecordsDeadline({
      requestedAt: new Date("2026-01-01"),
      upcomingMeetings: [
        { id: "m1", studentId: STUDENT, scheduledAt: "2026-01-20" },
      ],
      studentId: STUDENT,
    });
    expect(r.basis).toBe("before_next_meeting");
    expect(r.deadline.toISOString().slice(0, 10)).toBe("2026-01-19");
  });

  it("ignores meetings for other students", () => {
    const r = computeRecordsDeadline({
      requestedAt: new Date("2026-01-01"),
      upcomingMeetings: [
        { id: "m1", studentId: "s-other", scheduledAt: "2026-01-20" },
      ],
      studentId: STUDENT,
    });
    expect(r.basis).toBe("45_calendar_days");
  });

  it("ignores meetings in the past", () => {
    const r = computeRecordsDeadline({
      requestedAt: new Date("2026-01-01"),
      upcomingMeetings: [
        { id: "m1", studentId: STUDENT, scheduledAt: "2025-12-01" },
      ],
      studentId: STUDENT,
    });
    expect(r.basis).toBe("45_calendar_days");
  });

  it("uses earliest upcoming meeting when multiple are scheduled", () => {
    const r = computeRecordsDeadline({
      requestedAt: new Date("2026-01-01"),
      upcomingMeetings: [
        { id: "m1", studentId: STUDENT, scheduledAt: "2026-02-01" },
        { id: "m2", studentId: STUDENT, scheduledAt: "2026-01-15" }, // earlier
      ],
      studentId: STUDENT,
    });
    expect(r.basis).toBe("before_next_meeting");
    expect(r.deadline.toISOString().slice(0, 10)).toBe("2026-01-14");
  });
});

describe("tightenRequestsForScheduledMeeting", () => {
  it("tightens an open request when meeting falls before existing deadline", () => {
    const requests: RecordsRequest[] = [
      {
        id: "r-1",
        studentId: STUDENT,
        requestedAt: "2026-01-01",
        status: "received",
        responseDueAt: "2026-02-15",
      },
    ];
    const changes = tightenRequestsForScheduledMeeting({
      requests,
      meeting: { id: "m1", studentId: STUDENT, scheduledAt: "2026-01-20" },
    });
    expect(changes.length).toBe(1);
    expect(changes[0].newDueAt.toISOString().slice(0, 10)).toBe("2026-01-19");
  });

  it("does not tighten if request deadline is already before meeting", () => {
    const requests: RecordsRequest[] = [
      {
        id: "r-1",
        studentId: STUDENT,
        requestedAt: "2026-01-01",
        status: "received",
        responseDueAt: "2026-01-10",
      },
    ];
    const changes = tightenRequestsForScheduledMeeting({
      requests,
      meeting: { id: "m1", studentId: STUDENT, scheduledAt: "2026-01-20" },
    });
    expect(changes.length).toBe(0);
  });

  it("skips delivered or closed requests", () => {
    const requests: RecordsRequest[] = [
      {
        id: "r-1",
        studentId: STUDENT,
        requestedAt: "2026-01-01",
        status: "delivered",
        responseDueAt: "2026-02-15",
      },
      {
        id: "r-2",
        studentId: STUDENT,
        requestedAt: "2026-01-01",
        status: "closed",
        responseDueAt: "2026-02-15",
      },
    ];
    const changes = tightenRequestsForScheduledMeeting({
      requests,
      meeting: { id: "m1", studentId: STUDENT, scheduledAt: "2026-01-20" },
    });
    expect(changes.length).toBe(0);
  });
});
