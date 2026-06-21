/**
 * Property tests for the meetings.adjournMeeting access gate
 * (Tranche H.1 hardening / rotation 3+4 — property-style).
 *
 * The gate must hold under EVERY plugin-set shape: the organizer
 * always passes; the non-organizer NEVER passes; nothing else in
 * the host (other plugins' contributions, plugin order, presence
 * of noise plugins) changes the outcome.
 *
 * This is a "the contract holds no matter what" test — running
 * the same logical scenario across multiple plugin-set shapes
 * surfaces order-dependent bugs and silent overrides that a
 * single fixed-shape test would miss.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  definePlugin,
  type AccessPrincipal,
  type Plugin,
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
const NON_ORGANIZER: AccessPrincipal = {
  personId: "p-non-organizer",
  kind: "person",
};
const ANOTHER_NON_ORGANIZER: AccessPrincipal = {
  personId: "p-stranger",
  kind: "person",
};

/** A plugin with no access-control contributions at all. */
function silentNoise(id: string): Plugin {
  return definePlugin({
    id,
    version: "0",
    contributes: {},
  });
}

/** A plugin contributing its own access-control vocabulary that
 * doesn't touch meetings' surface — predicate id, etc. Used to
 * verify the meetings gate is unaffected by sibling vocabulary.
 * No projection / table — the boot validator accepts predicates
 * with no projection (stored-edge-only predicates are
 * legitimate per the H.1 design), and we don't need this
 * predicate to actually project for the property assertion. */
function loudNoise(id: string): Plugin {
  return definePlugin({
    id,
    version: "0",
    contributes: {
      accessControl: {
        nodeKinds: [{ id: `${id}.person` }, { id: `${id}.item` }],
        predicates: [
          {
            id: `${id}.RELATES_TO`,
            subjectKind: `${id}.person`,
            objectKind: `${id}.item`,
          },
        ],
      },
    },
  });
}

/** Configurations to test the gate under. Each entry is a list
 * of plugins INCLUDING meetings, in a specific order. */
function configurations(): { name: string; plugins: Plugin[] }[] {
  return [
    { name: "meetings alone", plugins: [meetingsPlugin] },
    {
      name: "meetings + silent noise (3 plugins)",
      plugins: [silentNoise("alpha"), meetingsPlugin, silentNoise("beta")],
    },
    {
      name: "meetings + loud noise plugin contributing its own vocabulary",
      plugins: [meetingsPlugin, loudNoise("siblingA")],
    },
    {
      name: "meetings AFTER multiple loud noise plugins",
      plugins: [loudNoise("nA"), loudNoise("nB"), meetingsPlugin],
    },
    {
      name: "meetings BEFORE multiple loud noise plugins",
      plugins: [meetingsPlugin, loudNoise("nC"), loudNoise("nD")],
    },
    {
      name: "meetings sandwiched between mixed noise",
      plugins: [
        silentNoise("s1"),
        loudNoise("lA"),
        meetingsPlugin,
        loudNoise("lB"),
        silentNoise("s2"),
      ],
    },
  ];
}

describe("meetings.adjournMeeting gate — property: holds under every plugin-set shape", () => {
  for (const { name, plugins } of configurations()) {
    describe(`config: ${name}`, () => {
      it("organizer can adjourn (policy passes; further errors are domain-level)", async () => {
        const { host } = await createTestHost({
          plugins,
          layers: [["base", {}]],
        });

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
        const meetingId = created.value.meetingId;

        const auditBefore = host.auditor.writer.drain().length;
        const result = await host.serverActionRegistry.run(
          "meetings.adjournMeeting",
          { meetingId },
          { actor: "p-organizer", principal: ORGANIZER },
        );
        // Policy passed: any failure must NOT be a policy denial.
        if (!result.ok) {
          expect(result.error).not.toMatch(/^policy:/);
        }
        const denials = host.auditor.writer
          .drain()
          .slice(auditBefore)
          .filter((r) => r.eventId === "access_control.denied");
        expect(denials).toHaveLength(0);
      });

      it("non-organizer denied", async () => {
        const { host } = await createTestHost({
          plugins,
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

        const result = await host.serverActionRegistry.run(
          "meetings.adjournMeeting",
          { meetingId },
          { actor: "p-non-organizer", principal: NON_ORGANIZER },
        );
        expect(result.ok).toBe(false);
        if (result.ok) throw new Error("expected denial");
        expect(result.error).toMatch(/^policy:/);
      });

      it("a different non-organizer (and any other stranger) denied", async () => {
        const { host } = await createTestHost({
          plugins,
          layers: [["base", {}]],
        });
        const created = await host.serverActionRegistry.run<CreateMeetingOutput>(
          "meetings.createMeeting",
          {
            studentId: "s3",
            organizerPersonId: "p-organizer",
            requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
          },
          { actor: "p-organizer", principal: ORGANIZER },
        );
        if (!created.ok) throw new Error(`createMeeting: ${created.error}`);
        const meetingId = created.value.meetingId;

        // Try a parade of personIds — none of them organizing this
        // meeting. ALL must deny.
        for (const principal of [
          NON_ORGANIZER,
          ANOTHER_NON_ORGANIZER,
          { personId: "", kind: "person" } as AccessPrincipal,
          { personId: "P-ORGANIZER", kind: "person" } as AccessPrincipal, // case-mismatch
          { personId: "p-organizer ", kind: "person" } as AccessPrincipal, // trailing space
          { personId: " p-organizer", kind: "person" } as AccessPrincipal, // leading space
          { personId: "p-organizer\n", kind: "person" } as AccessPrincipal,
        ]) {
          const result = await host.serverActionRegistry.run(
            "meetings.adjournMeeting",
            { meetingId },
            { actor: principal.personId || "anon", principal },
          );
          expect(result.ok).toBe(false);
          if (result.ok) {
            throw new Error(
              `unexpected allow for principal ${JSON.stringify(principal)} — non-organizer must NEVER successfully adjourn`,
            );
          }
          expect(result.error).toMatch(/^policy:/);
        }
      });

      it("the gate is meetingId-specific: organizer of meeting-A cannot adjourn meeting-B", async () => {
        const { host } = await createTestHost({
          plugins,
          layers: [["base", {}]],
        });

        const a = await host.serverActionRegistry.run<CreateMeetingOutput>(
          "meetings.createMeeting",
          {
            studentId: "sA",
            organizerPersonId: "p-organizer-A",
            requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
          },
          {
            actor: "p-organizer-A",
            principal: { personId: "p-organizer-A", kind: "person" },
          },
        );
        const b = await host.serverActionRegistry.run<CreateMeetingOutput>(
          "meetings.createMeeting",
          {
            studentId: "sB",
            organizerPersonId: "p-organizer-B",
            requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
          },
          {
            actor: "p-organizer-B",
            principal: { personId: "p-organizer-B", kind: "person" },
          },
        );
        if (!a.ok || !b.ok) throw new Error("createMeeting failures");

        // A organizes A — passes; A organizes B — DENIES.
        const xCanAdjournA = await host.serverActionRegistry.run(
          "meetings.adjournMeeting",
          { meetingId: a.value.meetingId },
          {
            actor: "p-organizer-A",
            principal: { personId: "p-organizer-A", kind: "person" },
          },
        );
        if (!xCanAdjournA.ok) {
          expect(xCanAdjournA.error).not.toMatch(/^policy:/);
        }

        const xCannotAdjournB = await host.serverActionRegistry.run(
          "meetings.adjournMeeting",
          { meetingId: b.value.meetingId },
          {
            actor: "p-organizer-A",
            principal: { personId: "p-organizer-A", kind: "person" },
          },
        );
        expect(xCannotAdjournB.ok).toBe(false);
        if (xCannotAdjournB.ok) throw new Error("cross-meeting bypass!");
        expect(xCannotAdjournB.error).toMatch(/^policy:/);
      });
    });
  }
});
