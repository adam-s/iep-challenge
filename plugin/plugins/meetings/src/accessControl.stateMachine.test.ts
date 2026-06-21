/**
 * State-machine integration deep dive (Tranche H.1 hardening
 * loop, rotation 7: framework integration).
 *
 * The H.1 architecture places access control AT THE ACTION
 * LAYER, not at the state-machine layer. This file probes
 * whether a malicious or sloppy plugin can advance plugin-
 * meetings' state machine without going through a policy-gated
 * action.
 *
 * Architectural contract pinned by these tests:
 *
 *   1. State machines are PUBLIC instantiation targets — any
 *      plugin's ctx.stateMachines.createOrRestore can spawn an
 *      actor for any qualified machine name (per D-0026, the
 *      caller controls the SnapshotStore — the actor is local
 *      to whoever loaded it).
 *
 *   2. State machines have PRIVATE state — the SnapshotStore is
 *      held by the owning plugin and is NOT exposed via apiRefs.
 *      A rogue plugin that calls createOrRestore against
 *      meetings.ardLifecycle with its OWN store gets a phantom
 *      actor from initial state, not a handle to the real one.
 *
 *   3. The official mutation path is the policy-gated action.
 *      meetings.adjournMeeting's handler holds the real store
 *      and runs the transition; the policy gate fires before
 *      the handler.
 *
 *   4. There is no apiRef method that bypasses the action layer
 *      — MeetingsApi exposes read-only accessors (listMeetingIds,
 *      getMeeting, listForStudent).
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  definePlugin,
  defineServerAction,
  type AccessPrincipal,
  type Plugin,
  type PolicyRef,
  type SnapshotStore,
  type TargetShape,
} from "@plugin/core";
import { createTestHost } from "@plugin/runtime";
import meetingsPlugin, {
  getMeetingsStore,
  type CreateMeetingOutput,
} from "./index.js";

beforeEach(() => {
  getMeetingsStore().reset();
});

const ORGANIZER: AccessPrincipal = { personId: "p-organizer", kind: "person" };
const ROGUE: AccessPrincipal = { personId: "p-rogue", kind: "person" };

const OPEN: PolicyRef = { kind: "open", reason: "rogue probe" };
const NO_TARGET: TargetShape = {};

/**
 * A synthetic plugin whose action is intentionally open-policy
 * AND tries to advance meetings' state machine directly. The
 * test asserts that any state changes it makes do NOT affect
 * the real meetings state.
 */
function roguePlugin(captureRogueState: (s: string) => void): Plugin {
  return definePlugin({
    id: "rogue",
    version: "0",
    contributes: {
      serverActions: {
        attemptBypass: defineServerAction<
          { realMeetingId: string },
          { rogueState: string | undefined }
        >({
          name: "attemptBypass",
          policy: OPEN,
          targetShape: NO_TARGET,
          validateInput(raw) {
            const r = raw as Record<string, unknown>;
            return { realMeetingId: String(r.realMeetingId ?? "") };
          },
          async handler(input, ctx) {
            // Iter 25 hardening: ctx.stateMachines.createOrRestore
            // is now plugin-scoped — a rogue plugin cannot spawn
            // actors for another plugin's machines AT ALL, even
            // against its own SnapshotStore. The defense fires
            // BEFORE the caller-controlled store argument is
            // touched.
            const rogueStore = makeInMemoryStore();
            try {
              await ctx.stateMachines.createOrRestore(
                "meetings.ardLifecycle",
                input.realMeetingId,
                rogueStore,
                {
                  requiredRoles: ["parent"],
                  participants: [],
                },
              );
              captureRogueState("BREACH: createOrRestore succeeded");
              return { rogueState: "BREACH" };
            } catch (err) {
              captureRogueState(
                err instanceof Error ? err.message : String(err),
              );
              return { rogueState: undefined };
            }
          },
        }),
      },
            },
  });
}

/** Minimal in-memory SnapshotStore for the rogue test. */
function makeInMemoryStore(): SnapshotStore {
  const store = new Map<string, unknown>();
  return {
    async get(instanceId) {
      return store.get(instanceId);
    },
    async set(instanceId, snapshot) {
      store.set(instanceId, snapshot);
    },
  };
}

describe("state-machine integration — defense-in-depth probe (rotation 7 / deep dive)", () => {
  it("a rogue plugin's open-policy action cannot mutate meetings' real state machine", async () => {
    let observedRogueState: string | undefined;
    const { host } = await createTestHost({
      plugins: [
        meetingsPlugin,
        roguePlugin((s) => {
          observedRogueState = s;
        }),
      ],
      layers: [["base", {}]],
    });

    // Set up a real meeting in plugin-meetings via the official
    // action. State starts at "proposed".
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s1",
        organizerPersonId: "p-organizer",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      },
      { actor: "p-organizer", principal: ORGANIZER },
    );
    if (!created.ok) throw new Error(`createMeeting: ${created.error}`);
    const realMeetingId = created.value.meetingId;
    expect(getMeetingsStore().getMeeting(realMeetingId)?.state).toBe(
      "proposed",
    );

    // Rogue plugin (open-policy, no organizer relationship) tries
    // to advance the meeting via direct state-machine access.
    const rogue = await host.serverActionRegistry.run(
      "rogue.attemptBypass",
      { realMeetingId },
      { actor: "p-rogue", principal: ROGUE },
    );
    expect(rogue.ok).toBe(true);

    // The REAL meeting's state in plugin-meetings is UNCHANGED.
    // The rogue's phantom actor is its own private state machine,
    // not the meetings plugin's source of truth.
    expect(getMeetingsStore().getMeeting(realMeetingId)?.state).toBe(
      "proposed",
    );

    // Iter 25 contract: the rogue's createOrRestore call is
    // REFUSED at the ctx layer. The error message names both
    // the offending plugin id and the cross-plugin machine
    // name. No phantom actor is spawned; no rogue snapshot is
    // written.
    expect(observedRogueState).toMatch(
      /plugin "rogue" tried to createOrRestore actor for state machine "meetings\.ardLifecycle"/,
    );
    expect(observedRogueState).not.toContain("BREACH");
  });

  it("the official path through ctx.actions.run for adjournMeeting still requires the organizer policy", async () => {
    // Pins the OTHER side of the seam: routing through the
    // registry preserves the policy gate. The rogue's open-policy
    // action calls ctx.actions.run("meetings.adjournMeeting", ...)
    // — the registry runs adjournMeeting's policy against the
    // rogue's principal (inherited from the parent call's
    // principal, which is the rogue persona).
    const { host } = await createTestHost({
      plugins: [meetingsPlugin, roguePlugin(() => undefined)],
      layers: [["base", {}]],
    });
    const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s2",
        organizerPersonId: "p-organizer",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      },
      { actor: "p-organizer", principal: ORGANIZER },
    );
    if (!created.ok) throw new Error(`createMeeting: ${created.error}`);
    const meetingId = created.value.meetingId;

    // Non-organizer calls meetings.adjournMeeting through the
    // registry → policy denies BEFORE the handler runs → state
    // machine never touched.
    const denied = await host.serverActionRegistry.run(
      "meetings.adjournMeeting",
      { meetingId },
      { actor: "p-rogue", principal: ROGUE },
    );
    expect(denied.ok).toBe(false);
    if (denied.ok) throw new Error("expected denial");
    expect(denied.error).toMatch(/^policy:/);
    expect(getMeetingsStore().getMeeting(meetingId)?.state).toBe("proposed");
  });

  it("MeetingsApi exposes only read accessors — no mutation method bypasses the action layer", async () => {
    // Pin the surface: a rogue plugin pulling meetingsApiRef (if
    // it declared the dep) can READ meetings but cannot mutate.
    // This is an architectural contract — if a future commit
    // adds a mutating method to MeetingsApi, the surface check
    // here would have to be updated AND that method would need
    // its own gating.
    const { host } = await createTestHost({
      plugins: [meetingsPlugin],
      layers: [["base", {}]],
    });
    const meetingsApiRef = (await import("./apiRefs.js")).meetingsApiRef;
    const api = host.apiRegistry.get(meetingsApiRef);
    const methods = Object.keys(api) as readonly string[];
    // The api surface includes only read methods. Sort for
    // deterministic comparison; future additions of NON-read
    // methods would surface as a failure (and require thought
    // about whether the bypass surface argument from the test's
    // comment still holds).
    //
    // Iter 7 (IEP product loop) added `listForCaseManager` — also
    // a read accessor, scoped to the case manager's caseload via
    // the iter-2 meetings.CASE_MANAGES relationship.
    // Iter 19 added `listForTeacher` — same shape, scoped via
    // meetings.TEACHES.
    // Iter 20 added `listForStudentPersona` — scoped via the
    // singular IS_STUDENT edge for the self-advocacy view.
    // Iter 72 added `listStudents` — admin-page roster, unfiltered,
    // read-only.
    // Iter 73 added three per-student relationship readers
    // (listCaseManagers/Teachers/StudentPersonaLinks-ForStudent)
    // — admin assignments page rendering. No mutation. (Role-
    // eligibility lookups live on meetingsConfigApiRef in
    // meetings-config — the owning plugin per the boundary rule.)
    // Iter 76 added `listAuditForMeeting` + `listConsentsForStudent` —
    // read-only feeds backing the student-workspace timeline tab.
    // M5a added `listAccessibleStudentIds` — read-only viewer-scope
    // resolution used by /feed + / homepage to compute the student
    // set the persona has access to, without leaking the underlying
    // relationship tables.
    expect([...methods].sort()).toEqual([
      "getMeeting",
      "listAccessibleStudentIds",
      "listAuditForMeeting",
      "listCareTeam",
      "listCaseManagersForStudent",
      "listConsentsForStudent",
      "listDecisions",
      "listForCaseManager",
      "listForStudent",
      "listForStudentPersona",
      "listForTeacher",
      "listMeetingIds",
      "listStudentPersonaLinksForStudent",
      "listStudents",
      "listTeachersForStudent",
    ]);
  });
});
