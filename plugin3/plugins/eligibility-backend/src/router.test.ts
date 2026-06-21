/**
 * The eligibility FLOW over a real boot: staff open → convene → determine
 * eligible/not-eligible (determination group), with the determination mirrored
 * to the view. Cross-role + lifecycle floors: a family member can't open/decide;
 * a determination needs the determination-group kind; out-of-order → CONFLICT.
 */
import { describe, it, expect } from "vitest";
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { eligibilityBackendPlugin, type EligibilityRouter } from "./index.js";

const M = "m-9";
const cm = { id: "casey", kind: "case_manager" };
const evaluator = { id: "priya", kind: "evaluator" };
const parent = { id: "pat", kind: "family" };

async function boot(): Promise<TestBackend> {
  let dir: DirectoryService | undefined;
  const seed = createBackendPlugin({
    pluginId: "seed",
    register(reg) {
      reg.registerInit({ deps: { directory: directoryServiceRef }, init: ({ directory }) => void (dir = directory) });
    },
  });
  const t = await bootTestBackend({
    features: [workflowServiceFactory, directoryServiceFactory, eligibilityBackendPlugin, seed],
  });
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.EVALUATES, subject: "priya", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
  return t;
}

describe("eligibility FLOW — full chain over a real boot", () => {
  it("open → convene → determine_eligible, with category/basis mirrored; floors hold", async () => {
    const t = await boot();
    const staff = t.client<EligibilityRouter>("eligibility", cm);
    const psych = t.client<EligibilityRouter>("eligibility", evaluator);
    const family = t.client<EligibilityRouter>("eligibility", parent);
    try {
      const opened = await staff.open.mutate({ matterId: M });
      expect(opened.state).toBe("pending");
      const workflowId = opened.id;

      // family cannot open or convene
      await expect(family.open.mutate({ matterId: M })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      await expect(family.convene.mutate({ workflowId })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

      // cannot determine before convening (machine guard)
      await expect(
        staff.determineEligible.mutate({ workflowId, category: "autism", basis: "x" }),
      ).rejects.toMatchObject({ data: { code: "CONFLICT" } });

      await staff.convene.mutate({ workflowId });

      // the evaluator (determination group) decides eligible
      const decided = await psych.determineEligible.mutate({
        workflowId,
        category: "specific_learning_disability",
        basis: "WISC + achievement gap",
      });
      expect(decided.state).toBe("eligible");
      expect(decided.category).toBe("specific_learning_disability");
      expect(decided.basis).toContain("WISC");

      // terminal — convene again is a CONFLICT
      await expect(staff.convene.mutate({ workflowId })).rejects.toMatchObject({ data: { code: "CONFLICT" } });
    } finally {
      await t.stop();
    }
  });

  it("determine_not_eligible path; family cannot decide (determination-group floor)", async () => {
    const t = await boot();
    const staff = t.client<EligibilityRouter>("eligibility", cm);
    const family = t.client<EligibilityRouter>("eligibility", parent);
    try {
      const { id: workflowId } = await staff.open.mutate({ matterId: M });
      await staff.convene.mutate({ workflowId });
      // a guardian is not in the determination group
      await expect(family.determineNotEligible.mutate({ workflowId, basis: "no" })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });
      const decided = await staff.determineNotEligible.mutate({ workflowId, basis: "criteria not met" });
      expect(decided.state).toBe("not_eligible");
      expect(decided.basis).toBe("criteria not met");
    } finally {
      await t.stop();
    }
  });
});
