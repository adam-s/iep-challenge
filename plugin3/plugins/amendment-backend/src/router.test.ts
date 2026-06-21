/**
 * The amendment FLOW over a real boot: a parent files → staff responds → staff
 * either consents (applied) or routes to an ARD (routed_to_meeting). Floors:
 * family may file/withdraw but not respond/consent/route; the ARD-route id is
 * mirrored to the view; out-of-order → CONFLICT.
 */
import { describe, it, expect } from "vitest";
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { amendmentBackendPlugin, type AmendmentRouter } from "./index.js";

const M = "m-9";
const cm = { id: "casey", kind: "case_manager" };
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
    features: [workflowServiceFactory, directoryServiceFactory, amendmentBackendPlugin, seed],
  });
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
  return t;
}

describe("amendment FLOW — full chain over a real boot", () => {
  it("parent files → staff responds → staff consents (applied); floors hold", async () => {
    const t = await boot();
    const staff = t.client<AmendmentRouter>("amendment", cm);
    const family = t.client<AmendmentRouter>("amendment", parent);
    try {
      const filed = await family.file.mutate({ matterId: M, initiator: "parent", summary: "fix minutes" });
      expect(filed.state).toBe("requested");
      expect(filed.initiator).toBe("parent");
      const workflowId = filed.id;

      // family cannot respond/consent (staff-only)
      await expect(family.respond.mutate({ workflowId })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      // cannot consent before responding (machine guard)
      await expect(staff.consent.mutate({ workflowId })).rejects.toMatchObject({ data: { code: "CONFLICT" } });

      await staff.respond.mutate({ workflowId });
      const applied = await staff.consent.mutate({ workflowId, note: "agreed" });
      expect(applied.state).toBe("applied");
      expect(applied.responseNote).toBe("agreed");
    } finally {
      await t.stop();
    }
  });

  it("route_to_meeting branch records the ARD workflow id; withdraw from requested", async () => {
    const t = await boot();
    const staff = t.client<AmendmentRouter>("amendment", cm);
    const family = t.client<AmendmentRouter>("amendment", parent);
    try {
      const { id: a } = await staff.file.mutate({ matterId: M, initiator: "district", summary: "goal change" });
      await staff.respond.mutate({ workflowId: a });
      const routed = await staff.routeToMeeting.mutate({ workflowId: a, routedToArdWorkflowId: "ard-123", note: "needs team" });
      expect(routed.state).toBe("routed_to_meeting");
      expect(routed.routedToArdWorkflowId).toBe("ard-123");

      // a second amendment withdrawn straight from requested
      const { id: b } = await family.file.mutate({ matterId: M, initiator: "parent", summary: "typo" });
      const withdrawn = await family.withdraw.mutate({ workflowId: b });
      expect(withdrawn.state).toBe("withdrawn");
    } finally {
      await t.stop();
    }
  });
});
