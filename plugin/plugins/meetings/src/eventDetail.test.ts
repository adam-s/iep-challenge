import { describe, expect, it } from "vitest";
import { buildEventDetails, type MeetingContext } from "./eventDetail.js";
import type { MeetingSummary } from "./apiRefs.js";

function summary(over: Partial<MeetingSummary> = {}): MeetingSummary {
  return {
    id: "meet_x",
    studentId: "s_x",
    state: "proposed",
    scheduledAt: null,
    heldAt: "2026-05-15T10:00:00Z",
    createdAt: "2026-05-10T00:00:00Z",
    noticeSentAt: "2026-05-11T00:00:00Z",
    noticeWaiverSignedAt: null,
    recessStartedAt: null,
    recessEndsAt: null,
    finalizedAt: null,
    ...over,
  };
}

function ctx(over: Partial<MeetingContext> = {}): MeetingContext {
  return {
    participants: [],
    audit: [],
    decisions: [],
    pwns: [],
    safeguards: [],
    ...over,
  };
}

const PERSONS: Record<string, { displayName: string; role: string }> = {
  cm1: { displayName: "Casey Liu", role: "case_manager" },
  fam1: { displayName: "Pat Rivera", role: "family" },
  get1: { displayName: "Tia Brooks", role: "gen_ed_teacher" },
};

function resolve(id: string) {
  return PERSONS[id];
}

describe("buildEventDetails", () => {
  it("populates People + Activity for a meeting with participants + audit", () => {
    const m = summary();
    const details = buildEventDetails([m], {
      resolvePerson: resolve,
      consents: [],
      contextByMeeting: new Map([
        [
          m.id,
          ctx({
            participants: [
              {
                id: "p1",
                meetingId: m.id,
                personId: "cm1",
                requiredRole: "lea_representative",
                attendedAt: m.heldAt,
                signatureAt: null,
                agreement: null,
              },
              {
                id: "p2",
                meetingId: m.id,
                personId: "fam1",
                requiredRole: "parent",
                attendedAt: null,
                signatureAt: null,
                agreement: null,
              },
            ],
            audit: [
              {
                id: "a1",
                meetingId: m.id,
                action: "meetings.convened",
                actorPersonId: "cm1",
                at: m.heldAt ?? "",
                metadata: {},
              },
            ],
          }),
        ],
      ]),
    });
    const heldDetail = details.get(`${m.id}:held`);
    expect(heldDetail).toBeDefined();
    expect(heldDetail?.people).toHaveLength(2);
    expect(heldDetail?.people?.[0]?.displayName).toBe("Casey Liu");
    expect(heldDetail?.activity).toHaveLength(1);
    expect(heldDetail?.activity?.[0]?.action).toBe("Meeting convened");
  });

  it("emits a Signatures sub-timeline on finalize-pending with per-actor status", () => {
    const m = summary({ heldAt: "2026-05-15T10:00:00Z" });
    const details = buildEventDetails([m], {
      resolvePerson: resolve,
      consents: [],
      contextByMeeting: new Map([
        [
          m.id,
          ctx({
            participants: [
              {
                id: "p1",
                meetingId: m.id,
                personId: "cm1",
                requiredRole: "lea_representative",
                attendedAt: m.heldAt,
                signatureAt: "2026-05-15T11:00:00Z",
                agreement: "agree",
              },
              {
                id: "p2",
                meetingId: m.id,
                personId: "fam1",
                requiredRole: "parent",
                attendedAt: m.heldAt,
                signatureAt: null,
                agreement: null,
              },
            ],
          }),
        ],
      ]),
    });
    const detail = details.get(`${m.id}:finalize-pending`);
    expect(detail?.subTimeline?.label).toBe("Signatures");
    const actors = detail?.subTimeline?.actors ?? [];
    expect(actors).toHaveLength(2);
    expect(actors[0]?.status).toBe("complete"); // signed first
    expect(actors[1]?.status).toBe("pending");
  });

  it("emits Decisions on held / finalize events with author displayName resolved", () => {
    const m = summary();
    const details = buildEventDetails([m], {
      resolvePerson: resolve,
      consents: [],
      contextByMeeting: new Map([
        [
          m.id,
          ctx({
            decisions: [
              {
                id: "d1",
                meetingId: m.id,
                authorPersonId: "cm1",
                body: "Team agreed to add OT services.",
                topic: "Services",
                createdAt: "2026-05-15T10:30:00Z",
                updatedAt: null,
              },
            ],
          }),
        ],
      ]),
    });
    const detail = details.get(`${m.id}:held`);
    expect(detail?.decisions).toHaveLength(1);
    expect(detail?.decisions?.[0]?.authorDisplayName).toBe("Casey Liu");
    expect(detail?.decisions?.[0]?.topic).toBe("Services");
  });

  it("attaches PWN paperwork to finalize-related events only", () => {
    const m = summary({ finalizedAt: "2026-05-20T00:00:00Z" });
    const details = buildEventDetails([m], {
      resolvePerson: resolve,
      consents: [],
      contextByMeeting: new Map([
        [
          m.id,
          ctx({
            pwns: [
              {
                id: "pwn1",
                meetingId: m.id,
                createdAt: "2026-05-16T00:00:00Z",
                createdBy: "cm1",
              },
            ],
          }),
        ],
      ]),
    });
    expect(details.get(`${m.id}:finalized`)?.paperwork).toHaveLength(1);
    expect(details.get(`${m.id}:held`)?.paperwork).toBeUndefined();
  });

  it("falls back to personaId when the resolver doesn't know the person", () => {
    const m = summary();
    const details = buildEventDetails([m], {
      resolvePerson: () => undefined,
      consents: [],
      contextByMeeting: new Map([
        [
          m.id,
          ctx({
            participants: [
              {
                id: "p1",
                meetingId: m.id,
                personId: "unknown_x",
                requiredRole: "parent",
                attendedAt: null,
                signatureAt: null,
                agreement: null,
              },
            ],
          }),
        ],
      ]),
    });
    const detail = details.get(`${m.id}:held`);
    expect(detail?.people?.[0]?.displayName).toBe("unknown_x");
    expect(detail?.people?.[0]?.role).toBe("Parent / guardian");
  });
});
