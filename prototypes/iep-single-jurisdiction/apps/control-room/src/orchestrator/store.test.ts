import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { stepDir as wireStepDir } from "../lib/wire";
import { RunStore, newRunId } from "./store";

// store.ts owns the writer side of the snapshot URL contract; wire.ts
// owns the reader side (the dashboard composes screenshot URLs from
// it). They must agree EXACTLY — a 1-character drift produces a
// dashboard that 404s every snapshot. Cross-pinned here so the next
// refactor of either format can't sneak through.

describe("RunStore.stepDir", () => {
  it("agrees with wire.stepDir(stepIndex, stepId) across a representative set", () => {
    const store = new RunStore("wf", "run-abc");
    const samples = [
      [0, "baseline"],
      [1, "01-cm-creates-eval"],
      [42, "transition"],
      [9999, "z"],
    ] as const;
    for (const [i, id] of samples) {
      const fromStore = store.stepDir(i, id);
      // RunStore.stepDir returns an absolute path; the folder name is
      // its last segment.
      const lastSegment = fromStore.split("/").pop();
      expect(lastSegment).toBe(wireStepDir(i, id));
    }
  });

  it("places the step folder under {baseDir}/steps/", () => {
    const store = new RunStore("wf", "run-abc");
    const dir = store.stepDir(0, "x");
    expect(dir).toContain(`${resolve(store.baseDir())}/steps/`);
    expect(dir.endsWith("0000-x")).toBe(true);
  });
});

describe("newRunId", () => {
  it("returns a non-empty string", () => {
    const id = newRunId();
    expect(typeof id).toBe("string");
    expect(id.length).toBeGreaterThan(0);
  });

  it("matches the SAFE_ID charset that http.ts validates", () => {
    // http.ts enforces /^[A-Za-z0-9][A-Za-z0-9_-]*$/ on incoming runId
    // path segments. If newRunId() ever produces a value the HTTP layer
    // rejects, the dashboard can't fetch its own runs.
    const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
    for (let i = 0; i < 100; i++) {
      const id = newRunId();
      expect(id).toMatch(SAFE_ID);
    }
  });

  it("produces distinct ids on consecutive calls", () => {
    // Uniqueness-by-construction (epoch ms + hrtime tail) — a regression
    // that collapses the hrtime tail would start overwriting runs.
    const ids = new Set<string>();
    for (let i = 0; i < 50; i++) {
      ids.add(newRunId());
    }
    expect(ids.size).toBe(50);
  });
});
