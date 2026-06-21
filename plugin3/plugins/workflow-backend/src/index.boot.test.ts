/**
 * The WIRED seam: a real backend boot resolves `workflowServiceRef` and injects
 * it into a consuming plugin. This proves what the unit test can't — that the
 * factory registers as a backend feature, ensures its table on first injection,
 * and binds to the booted (shared) Drizzle connection. Mirrors the pattern in
 * backend-defaults/createBackend.test.ts (capture the injected dep in a closure).
 */
import { describe, it, expect } from "vitest";
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { createBackend } from "@keystone/backend-defaults";
import { workflowServiceFactory, workflowServiceRef, type WorkflowService } from "./index.js";

const base = { backend: { port: 0, database: { path: ":memory:" } } };

describe("workflowServiceFactory — boot + injection (integration)", () => {
  it("a consuming plugin injects the service; CRUD works over the booted DB", async () => {
    let svc: WorkflowService | undefined;
    const probe = createBackendPlugin({
      pluginId: "probe",
      register(reg) {
        reg.registerInit({
          deps: { workflows: workflowServiceRef },
          init({ workflows }) {
            svc = workflows;
          },
        });
      },
    });

    const backend = createBackend({ config: base });
    backend.add(workflowServiceFactory);
    backend.add(probe);
    try {
      await backend.start();
      expect(svc).toBeDefined();

      // The table was ensured by the factory on injection — CRUD round-trips.
      const created = svc!.createWorkflow({
        id: "wf-boot",
        matterId: "m-boot",
        type: "pwn",
        machineId: "pwn.flow",
        state: "draft",
      });
      expect(created.id).toBe("wf-boot");
      expect(svc!.getWorkflow("wf-boot")?.matterId).toBe("m-boot");
      expect(svc!.listWorkflowsForMatter("m-boot").map((w) => w.id)).toEqual(["wf-boot"]);
      expect(svc!.countWorkflows()).toBe(1);
    } finally {
      await backend.stop();
    }
  });

  it("two plugins injecting the service share one table (same booted connection)", async () => {
    let a: WorkflowService | undefined;
    let b: WorkflowService | undefined;
    const mk = (id: string, sink: (s: WorkflowService) => void) =>
      createBackendPlugin({
        pluginId: id,
        register(reg) {
          reg.registerInit({ deps: { workflows: workflowServiceRef }, init: ({ workflows }) => sink(workflows) });
        },
      });

    const backend = createBackend({ config: base });
    backend.add(workflowServiceFactory);
    backend.add(mk("alpha", (s) => (a = s)));
    backend.add(mk("beta", (s) => (b = s)));
    try {
      await backend.start();
      // Different per-plugin instances, but the same underlying table.
      a!.createWorkflow({ id: "wf-x", matterId: "m-1", type: "pwn", machineId: "pwn.flow", state: "draft" });
      expect(b!.getWorkflow("wf-x")?.id).toBe("wf-x"); // beta reads what alpha wrote
    } finally {
      await backend.stop();
    }
  });
});
