import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { parseWorkflow } from "./workflow-schema";

const WORKFLOWS_DIR = path.resolve(__dirname, "../../workflows");

describe("parseWorkflow", () => {
  it("accepts a minimal act-only workflow and preserves every field", () => {
    const w = parseWorkflow({
      id: "x",
      title: "X",
      cast: ["administrator"],
      seed: "fresh-seed",
      steps: [
        { id: "00", kind: "snapshot" },
        {
          id: "01",
          kind: "act",
          actor: "administrator",
          act: { name: "evaluation.create" },
        },
      ],
    });
    expect(w.id).toBe("x");
    expect(w.title).toBe("X");
    expect(w.cast).toEqual(["administrator"]);
    expect(w.seed).toBe("fresh-seed");
    expect(w.steps).toHaveLength(2);
    expect(w.steps[0]).toEqual({ id: "00", kind: "snapshot" });
    expect(w.steps[1]).toEqual({
      id: "01",
      kind: "act",
      actor: "administrator",
      act: { name: "evaluation.create" },
    });
  });

  it("rejects a workflow whose cast names an unknown persona label", () => {
    expect(() =>
      parseWorkflow({
        id: "x",
        title: "X",
        cast: ["case-manager"],
        seed: "fresh-seed",
        steps: [{ id: "01", kind: "snapshot" }],
      }),
    ).toThrow();
  });

  it("rejects an act step whose actor is an unknown persona label", () => {
    expect(() =>
      parseWorkflow({
        id: "x",
        title: "X",
        cast: ["administrator"],
        seed: "fresh-seed",
        steps: [
          {
            id: "01",
            kind: "act",
            actor: "lea_rep",
            act: { name: "evaluation.create" },
          },
        ],
      }),
    ).toThrow();
  });

  it("rejects an unknown step kind", () => {
    expect(() =>
      parseWorkflow({
        id: "x",
        title: "X",
        cast: ["administrator"],
        seed: "fresh-seed",
        steps: [{ id: "01", kind: "teleport" }],
      }),
    ).toThrow();
  });

  it("rejects workflow id with disallowed characters", () => {
    expect(() =>
      parseWorkflow({
        id: "../etc/passwd",
        title: "X",
        cast: ["administrator"],
        seed: "fresh-seed",
        steps: [{ id: "01", kind: "snapshot" }],
      }),
    ).toThrow();
  });

  it("accepts an act step with a values map for form-fill", () => {
    const w = parseWorkflow({
      id: "x",
      title: "X",
      cast: ["case_manager"],
      seed: "fresh-seed",
      steps: [
        {
          id: "01-create",
          kind: "act",
          actor: "case_manager",
          act: { name: "evaluation.create" },
          values: {
            studentId: "label:Ada Lovelace",
            evaluationType: "initial_fie",
          },
        },
      ],
    });
    const step = w.steps[0];
    expect(step.kind).toBe("act");
    if (step.kind === "act") {
      expect(step.values).toEqual({
        studentId: "label:Ada Lovelace",
        evaluationType: "initial_fie",
      });
    }
  });

  it("rejects a values map with an empty key", () => {
    expect(() =>
      parseWorkflow({
        id: "x",
        title: "X",
        cast: ["case_manager"],
        seed: "fresh-seed",
        steps: [
          {
            id: "01",
            kind: "act",
            actor: "case_manager",
            act: { name: "evaluation.create" },
            values: { "": "x" },
          },
        ],
      }),
    ).toThrow();
  });

  // Navigate step path is regex-restricted so a typo'd or hostile path
  // fails at parseWorkflow rather than at runtime when Playwright would
  // happily honour any URL string.
  it("accepts a navigate step with an absolute path inside the regex", () => {
    const w = parseWorkflow({
      id: "x",
      title: "X",
      cast: ["administrator"],
      seed: "fresh-seed",
      steps: [
        { id: "00", kind: "snapshot" },
        {
          id: "01",
          kind: "navigate",
          actor: "administrator",
          path: "/evaluations",
        },
      ],
    });
    const nav = w.steps[1];
    if (nav.kind !== "navigate") throw new Error("narrow");
    expect(nav.path).toBe("/evaluations");
  });

  it("rejects a navigate step with a relative path (no leading slash)", () => {
    expect(() =>
      parseWorkflow({
        id: "x",
        title: "X",
        cast: ["administrator"],
        seed: "fresh-seed",
        steps: [
          {
            id: "01",
            kind: "navigate",
            actor: "administrator",
            path: "evaluations",
          },
        ],
      }),
    ).toThrow();
  });

  it("rejects a navigate step with path traversal", () => {
    expect(() =>
      parseWorkflow({
        id: "x",
        title: "X",
        cast: ["administrator"],
        seed: "fresh-seed",
        steps: [
          {
            id: "01",
            kind: "navigate",
            actor: "administrator",
            path: "/../etc/passwd",
          },
        ],
      }),
    ).toThrow();
  });

  it("rejects a navigate step whose path contains a javascript scheme", () => {
    expect(() =>
      parseWorkflow({
        id: "x",
        title: "X",
        cast: ["administrator"],
        seed: "fresh-seed",
        steps: [
          {
            id: "01",
            kind: "navigate",
            actor: "administrator",
            path: "javascript:alert(1)",
          },
        ],
      }),
    ).toThrow();
  });

  it("rejects barrier / wait / assert-only step kinds (minimum DSL)", () => {
    for (const badKind of ["barrier", "wait", "assert-only"]) {
      expect(() =>
        parseWorkflow({
          id: "x",
          title: "X",
          cast: ["administrator"],
          seed: "fresh-seed",
          steps: [{ id: "01", kind: badKind }],
        }),
      ).toThrow();
    }
  });
});

// Every shipped workflow JSON must parse against the schema. A typo in
// a step kind or a renamed persona label silently breaks a journey at
// runtime; this test fails the build instead so the drift is caught
// where it's written.
describe("workflows/*.json", () => {
  const files = readdirSync(WORKFLOWS_DIR).filter((f) => f.endsWith(".json"));

  it("the workflows directory contains at least one journey", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const file of files) {
    it(`${file} parses against the workflow schema`, () => {
      const raw = JSON.parse(
        readFileSync(path.join(WORKFLOWS_DIR, file), "utf8"),
      );
      const w = parseWorkflow(raw);
      expect(w.id).toBeTruthy();
      expect(w.steps.length).toBeGreaterThan(0);
    });
  }
});
