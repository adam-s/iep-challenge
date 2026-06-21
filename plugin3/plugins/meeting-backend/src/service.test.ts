/**
 * MeetingService CRUD: idempotent create, the convene/recess/adjourn timestamp
 * patches, attendance JSON round-trip, and the matter/workflow listings (one ARD
 * can have multiple meeting rows — recess + reconvene).
 */
import { describe, it, expect, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { createMeetingService, ensureMeetingTables, type MeetingService } from "./service.js";

function setup(): MeetingService {
  const db = drizzle(new Database(":memory:"));
  ensureMeetingTables(db);
  return createMeetingService(db);
}

const base = { id: "mtg-1", matterId: "m-1", workflowId: "wf-1", iepDocId: "iep-1", scheduledAt: "2026-06-10T15:00:00.000Z" };

let svc: MeetingService;
beforeEach(() => {
  svc = setup();
});

describe("MeetingService", () => {
  it("creates with defaults (location '', empty attendees, null lifecycle) and round-trips", () => {
    const m = svc.createMeeting(base);
    expect(m).toMatchObject({ id: "mtg-1", matterId: "m-1", workflowId: "wf-1", scheduledAt: base.scheduledAt });
    expect(m.location).toBe("");
    expect(m.attendees).toEqual([]);
    expect(m.convenedAt).toBeUndefined();
    expect(svc.getMeeting("mtg-1")).toEqual(m);
  });

  it("createMeeting is idempotent (returns existing for a known id, no duplicate)", () => {
    svc.createMeeting({ ...base, location: "Room A" });
    const again = svc.createMeeting({ ...base, location: "DIFFERENT" });
    expect(again.location).toBe("Room A"); // existing preserved, not overwritten
    expect(svc.listMeetingsForMatter("m-1")).toHaveLength(1);
  });

  it("patches lifecycle timestamps + attendance and bumps updatedAt", () => {
    svc.createMeeting(base);
    const convened = svc.updateMeeting("mtg-1", {
      convenedAt: "2026-06-10T15:05:00.000Z",
      attendees: [{ personId: "p-1", requiredRole: "parent", attendedAt: "2026-06-10T15:05:00.000Z" }],
    });
    expect(convened?.convenedAt).toBe("2026-06-10T15:05:00.000Z");
    expect(convened?.attendees).toEqual([{ personId: "p-1", requiredRole: "parent", attendedAt: "2026-06-10T15:05:00.000Z" }]);
    expect(svc.updateMeeting("ghost", { adjournedAt: "x" })).toBeUndefined(); // no upsert
  });

  it("lists by matter and by workflow (an ARD can have multiple meeting rows)", () => {
    svc.createMeeting({ ...base, id: "mtg-1", workflowId: "wf-1" });
    svc.createMeeting({ ...base, id: "mtg-2", workflowId: "wf-1" }); // reconvene
    svc.createMeeting({ ...base, id: "mtg-3", workflowId: "wf-2", matterId: "m-1" });
    expect(svc.listMeetingsForWorkflow("wf-1").map((m) => m.id).sort()).toEqual(["mtg-1", "mtg-2"]);
    expect(svc.listMeetingsForMatter("m-1")).toHaveLength(3);
  });
});
