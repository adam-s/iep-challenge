import { describe, expect, it } from "vitest";
import type { PersonaSnapshot, RunManifest } from "../../../lib/wire";
import { buildGridViewModel, jpgUrlBuilder } from "./view-model";

const manifest: RunManifest = {
  workflowId: "evaluation-pipeline-v1",
  runId: "abc",
  fixture: "fresh-seed",
  cast: ["administrator", "case_manager", "teacher", "guardian"],
  stepIds: ["00-baseline", "01-cm-to-new-eval", "02-cm-creates-evaluation"],
  startedAt: "2026-05-15T21:00:00Z",
};

function snapshot(
  overrides: Partial<PersonaSnapshot> & { label: string },
): PersonaSnapshot {
  return {
    kind: "changed",
    personId: "p",
    displayName: overrides.label,
    url: "http://localhost:3003/",
    viewport: { w: 1440, h: 900 },
    derived: {
      queue: [],
      badges: [],
      visibleStudents: [],
      auditSlice: [],
      decisionsAvailable: [],
    },
    derivedHash: "fixture0000000000",
    rendered: {
      url: "http://localhost:3003/",
      pageTitle: "",
      visibleHeadings: [],
      queueItems: [],
      actions: [],
      consoleErrors: [],
    },
    agreement: { ok: true, mismatches: [] },
    navigatedTo: [],
    ...overrides,
  } as PersonaSnapshot;
}

describe("buildGridViewModel", () => {
  it("builds a row per persona in cast order", () => {
    const vm = buildGridViewModel({
      manifest,
      snapshots: new Map(),
      jpgUrlFor: () => "",
    });
    expect(vm.personaLabels).toEqual([
      "administrator",
      "case_manager",
      "teacher",
      "guardian",
    ]);
    expect(vm.cells).toHaveLength(4);
  });

  it("builds a column per step in step order", () => {
    const vm = buildGridViewModel({
      manifest,
      snapshots: new Map(),
      jpgUrlFor: () => "",
    });
    expect(vm.stepIds).toEqual([
      "00-baseline",
      "01-cm-to-new-eval",
      "02-cm-creates-evaluation",
    ]);
    expect(vm.cells[0]).toHaveLength(3);
  });

  it("colors cells green when agreement is clean", () => {
    const snapshots = new Map<string, PersonaSnapshot | null>();
    snapshots.set(
      "0:administrator",
      snapshot({ label: "administrator", agreement: { ok: true, mismatches: [] } }),
    );
    const vm = buildGridViewModel({
      manifest,
      snapshots,
      jpgUrlFor: () => "",
    });
    expect(vm.cells[0][0].tone).toBe("ok");
    expect(vm.cells[0][0].mismatchCount).toBe(0);
  });

  it("colors cells red when agreement has mismatches", () => {
    const snapshots = new Map<string, PersonaSnapshot | null>();
    snapshots.set(
      "0:case_manager",
      snapshot({
        label: "case_manager",
        agreement: {
          ok: false,
          mismatches: [
            { kind: "console-error", message: "a" },
            { kind: "console-error", message: "b" },
          ],
        },
      }),
    );
    const vm = buildGridViewModel({
      manifest,
      snapshots,
      jpgUrlFor: () => "",
    });
    expect(vm.cells[1][0].tone).toBe("warn");
    expect(vm.cells[1][0].mismatchCount).toBe(2);
  });

  it("marks cells empty when no snapshot was captured", () => {
    const snapshots = new Map<string, PersonaSnapshot | null>();
    snapshots.set("0:administrator", null);
    const vm = buildGridViewModel({
      manifest,
      snapshots,
      jpgUrlFor: () => "",
    });
    expect(vm.cells[0][0].tone).toBe("empty");
    expect(vm.cells[0][0].snapshot).toBeUndefined();
  });

  it("encodes cellId as `${stepIndex}.${personaLabel}` for drawer routing", () => {
    const vm = buildGridViewModel({
      manifest,
      snapshots: new Map(),
      jpgUrlFor: () => "",
    });
    expect(vm.cells[0][0].cellId).toBe("0.administrator");
    expect(vm.cells[2][1].cellId).toBe("1.teacher");
    expect(vm.cellById.get("2.guardian")?.personaLabel).toBe("guardian");
  });
});

describe("jpgUrlBuilder", () => {
  it("produces /api/jpg paths with the correct stepDir folder shape", () => {
    const builder = jpgUrlBuilder("evaluation-pipeline-v1", "abc-def");
    expect(builder(0, "00-baseline", "administrator")).toBe(
      "/api/jpg/evaluation-pipeline-v1/abc-def/0000-00-baseline/administrator.jpg",
    );
    expect(builder(7, "07-cm-eligibility-determined", "guardian")).toBe(
      "/api/jpg/evaluation-pipeline-v1/abc-def/0007-07-cm-eligibility-determined/guardian.jpg",
    );
  });
});
