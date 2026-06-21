import { beforeEach, describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import meetingsPlugin, { getMeetingsStore, meetingsApiRef } from "./index.js";
import {
  buildJourneyFacts,
  eventsFromFacts,
  relativeFor,
  statusFor,
  type JourneyFact,
} from "./journey.js";
import {
  getOrComputeJourneyFacts,
  journeyCacheStats,
  resetJourneyCache,
} from "./journeyCache.js";
import type { MeetingSummary } from "./apiRefs.js";

const TODAY = new Date("2026-05-23T12:00:00Z");
const YESTERDAY = "2026-05-22T08:00:00Z";
const TOMORROW = "2026-05-24T15:00:00Z";

function summary(overrides: Partial<MeetingSummary> = {}): MeetingSummary {
  return {
    id: "meet_test_1",
    studentId: "s_test_1",
    state: "proposed",
    scheduledAt: null,
    heldAt: null,
    createdAt: YESTERDAY,
    noticeSentAt: null,
    noticeWaiverSignedAt: null,
    recessStartedAt: null,
    recessEndsAt: null,
    finalizedAt: null,
    ...overrides,
  };
}

describe("buildJourneyFacts (pure derivation)", () => {
  it("emits per-meeting history + synthesizes a next-gate + projects the remaining arc for a freshly-created active meeting", () => {
    const facts = buildJourneyFacts([summary()]);
    // proposed (history) + notice-pending (next-gate) +
    // projected-convene (future) + projected-finalize (future).
    expect(facts.map((f) => f.id)).toEqual([
      "meet_test_1:proposed",
      "meet_test_1:notice-pending",
      "meet_test_1:projected-convene",
      "meet_test_1:projected-finalize",
    ]);
    expect(facts[0]?.kind).toBe("history");
    expect(facts[1]?.kind).toBe("next-gate");
    expect(facts[2]?.kind).toBe("future");
    expect(facts[3]?.kind).toBe("future");
  });

  it("emits history facts for every set timestamp", () => {
    const facts = buildJourneyFacts([
      summary({
        noticeSentAt: YESTERDAY,
        scheduledAt: TOMORROW,
        heldAt: TOMORROW,
        finalizedAt: TOMORROW,
      }),
    ]);
    // proposed + notice + held + finalized = 4 history facts.
    // The meeting is finalized so no next-gate. But because there's
    // a most-recently-finalized meeting AND no active meeting, the
    // annual-review projection fires → 5 total.
    expect(facts).toHaveLength(5);
    expect(facts.slice(0, 4).map((f) => f.id)).toEqual([
      "meet_test_1:proposed",
      "meet_test_1:notice",
      "meet_test_1:held",
      "meet_test_1:finalized",
    ]);
    for (const f of facts.slice(0, 4)) expect(f.kind).toBe("history");
    expect(facts[4]?.id).toBe("meet_test_1:annual-review");
    expect(facts[4]?.kind).toBe("future");
  });

  it("sorts events chronologically with date-less facts last", () => {
    const facts = buildJourneyFacts([
      summary({
        createdAt: "2026-01-01T00:00:00Z",
        scheduledAt: "2026-02-01T00:00:00Z",
      }),
    ]);
    // proposed (Jan 1) → scheduled (Feb 1) → projected-finalize
    // (Feb 2, anchored to scheduled+1d so it sorts after the
    // meeting itself) → notice-pending (date-less, sorts last).
    expect(facts.map((f) => f.id)).toEqual([
      "meet_test_1:proposed",
      "meet_test_1:scheduled",
      "meet_test_1:projected-finalize",
      "meet_test_1:notice-pending",
    ]);
  });

  it("is pure: same input array yields a structurally equal output", () => {
    const m = [summary()];
    expect(buildJourneyFacts(m)).toEqual(buildJourneyFacts(m));
  });

  it("projects 'Convene meeting' + 'Finalize IEP' for an active meeting that hasn't yet convened", () => {
    const facts = buildJourneyFacts([summary()]);
    const ids = facts.map((f) => f.id);
    expect(ids).toContain("meet_test_1:projected-convene");
    expect(ids).toContain("meet_test_1:projected-finalize");
    const convene = facts.find((f) => f.id === "meet_test_1:projected-convene");
    expect(convene?.kind).toBe("future");
  });

  it("projects an annual review 1 year after the most recently finalized meeting", () => {
    const facts = buildJourneyFacts([
      summary({
        id: "meet_old",
        createdAt: "2026-01-01T00:00:00Z",
        noticeSentAt: "2026-01-05T00:00:00Z",
        heldAt: "2026-01-15T00:00:00Z",
        finalizedAt: "2026-01-20T00:00:00Z",
      }),
    ]);
    const review = facts.find((f) => f.id === "meet_old:annual-review");
    expect(review).toBeDefined();
    expect(review?.kind).toBe("future");
    expect(review?.at).toBe(new Date(
      Date.parse("2026-01-20T00:00:00Z") + 365 * 86_400_000,
    ).toISOString());
  });

  it("projects a triennial reevaluation 3 years after the FIE date", () => {
    const facts = buildJourneyFacts([summary()], {
      fieCompletedOn: "2024-09-01T00:00:00Z",
    });
    const reeval = facts.find((f) => f.id === "student:reeval-due");
    expect(reeval).toBeDefined();
    expect(reeval?.kind).toBe("future");
    expect(reeval?.at).toBe(new Date(
      Date.parse("2024-09-01T00:00:00Z") + 3 * 365 * 86_400_000,
    ).toISOString());
  });

  it("does not project an annual review when an active meeting is already in flight (that meeting IS the next review)", () => {
    const facts = buildJourneyFacts([
      summary({
        id: "meet_finalized",
        createdAt: "2026-01-01T00:00:00Z",
        heldAt: "2026-01-15T00:00:00Z",
        finalizedAt: "2026-01-20T00:00:00Z",
      }),
      summary({
        id: "meet_active",
        createdAt: "2027-01-01T00:00:00Z",
      }),
    ]);
    expect(facts.some((f) => f.id === "meet_finalized:annual-review")).toBe(
      false,
    );
  });
});

describe("statusFor + relativeFor (time-derived)", () => {
  it("statusFor maps kind=next-gate to 'current'", () => {
    const f: JourneyFact = {
      id: "x",
      at: null,
      label: "x",
      kind: "next-gate",
    };
    expect(statusFor(f, TODAY)).toBe("current");
  });

  it("statusFor maps kind=future to 'upcoming'", () => {
    const f: JourneyFact = {
      id: "x",
      at: TOMORROW,
      label: "x",
      kind: "future",
    };
    expect(statusFor(f, TODAY)).toBe("upcoming");
  });

  it("statusFor maps history facts in the past to 'complete'", () => {
    const f: JourneyFact = {
      id: "x",
      at: YESTERDAY,
      label: "x",
      kind: "history",
    };
    expect(statusFor(f, TODAY)).toBe("complete");
  });

  it("relativeFor produces stable relative labels", () => {
    expect(relativeFor(YESTERDAY, TODAY)).toBe("yesterday");
    expect(relativeFor(TOMORROW, TODAY)).toBe("tomorrow");
    expect(relativeFor("2026-05-23T18:00:00Z", TODAY)).toBe("today");
    expect(relativeFor("2026-05-30T12:00:00Z", TODAY)).toBe("in 7d");
    expect(relativeFor("2026-05-13T12:00:00Z", TODAY)).toBe("10d ago");
    expect(relativeFor(null, TODAY)).toBeNull();
  });

  it("relativeFor scales to months + years for far-out projections", () => {
    // ~3 months future: 2026-05-23 + 90d = 2026-08-21
    expect(relativeFor("2026-08-21T12:00:00Z", TODAY)).toBe("in 3mo");
    // ~1 year future
    expect(relativeFor("2027-05-23T12:00:00Z", TODAY)).toBe("in 1y");
    // ~3 years future
    expect(relativeFor("2029-05-23T12:00:00Z", TODAY)).toBe("in 3y");
    // Far past
    expect(relativeFor("2023-05-23T12:00:00Z", TODAY)).toBe("3y ago");
  });

  it("eventsFromFacts stitches status + relative onto every fact", () => {
    const f: JourneyFact = {
      id: "x",
      at: YESTERDAY,
      label: "x",
      kind: "history",
    };
    const events = eventsFromFacts([f], TODAY);
    expect(events).toHaveLength(1);
    expect(events[0]?.status).toBe("complete");
    expect(events[0]?.relative).toBe("yesterday");
    // Original fact fields preserved.
    expect(events[0]?.id).toBe("x");
    expect(events[0]?.at).toBe(YESTERDAY);
  });
});

describe("journeyCache (cache + invalidation)", () => {
  beforeEach(() => {
    resetJourneyCache();
    getMeetingsStore().reset();
  });

  async function seedMeeting() {
    const fixture = await createTestHost({
      plugins: [meetingsPlugin],
      layers: [["base", {}]],
    });
    const store = getMeetingsStore();
    store.upsertStudent({
      id: "s_cache_1",
      firstName: "Test",
      lastName: "Student",
      dateOfBirth: "2015-09-01",
      grade: "5",
      homeLanguage: "English",
      fieCompletedOn: null,
    });
    store.createMeeting({
      id: "meet_cache_1",
      studentId: "s_cache_1",
      state: "proposed",
      scheduledAt: null,
      heldAt: null,
      createdAt: "2026-05-20T00:00:00Z",
      noticeSentAt: null,
      noticeWaiverSignedAt: null,
      recessStartedAt: null,
      recessEndsAt: null,
      finalizedAt: null,
      requiredRoles: [],
      organizerPersonId: null,
    });
    return { fixture, store };
  }

  it("no input change → second call is a cache hit (zero recompute)", async () => {
    const { fixture, store } = await seedMeeting();
    const api = fixture.host.apiRegistry.get(meetingsApiRef);

    const first = getOrComputeJourneyFacts("s_cache_1", api, store);
    expect(journeyCacheStats()).toMatchObject({
      hits: 0,
      misses: 1,
      computes: 1,
    });

    const second = getOrComputeJourneyFacts("s_cache_1", api, store);
    expect(journeyCacheStats()).toMatchObject({
      hits: 1,
      misses: 1,
      computes: 1, // unchanged — second call was a hit
    });
    // Reference equality: cache returned the same array instance.
    expect(second).toBe(first);
  });

  it("input change → cache miss + recompute on next call", async () => {
    const { fixture, store } = await seedMeeting();
    const api = fixture.host.apiRegistry.get(meetingsApiRef);

    const first = getOrComputeJourneyFacts("s_cache_1", api, store);
    expect(journeyCacheStats().computes).toBe(1);

    // Mutate a journey-relevant column: notice sent. Fingerprint
    // changes → cache key changes → next call misses.
    store.updateMeeting("meet_cache_1", {
      noticeSentAt: "2026-05-21T10:00:00Z",
    });

    const second = getOrComputeJourneyFacts("s_cache_1", api, store);
    expect(journeyCacheStats()).toMatchObject({
      misses: 2,
      computes: 2,
    });
    // The output now includes the new notice fact.
    expect(second).not.toBe(first);
    expect(second.some((f) => f.id === "meet_cache_1:notice")).toBe(true);
    expect(first.some((f) => f.id === "meet_cache_1:notice")).toBe(false);
  });

  it("two students get independent cache entries", async () => {
    const { fixture, store } = await seedMeeting();
    store.upsertStudent({
      id: "s_cache_2",
      firstName: "Other",
      lastName: "Student",
      dateOfBirth: "2017-04-12",
      grade: "3",
      homeLanguage: "English",
      fieCompletedOn: null,
    });
    const api = fixture.host.apiRegistry.get(meetingsApiRef);

    getOrComputeJourneyFacts("s_cache_1", api, store);
    getOrComputeJourneyFacts("s_cache_2", api, store);
    expect(journeyCacheStats().size).toBe(2);

    // Re-query each — both should hit, neither should miss again.
    getOrComputeJourneyFacts("s_cache_1", api, store);
    getOrComputeJourneyFacts("s_cache_2", api, store);
    expect(journeyCacheStats()).toMatchObject({
      hits: 2,
      misses: 2,
      computes: 2,
    });
  });
});
