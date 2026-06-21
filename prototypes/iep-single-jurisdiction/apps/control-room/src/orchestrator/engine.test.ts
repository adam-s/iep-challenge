import { describe, it, expect } from "vitest";
import { actSelector, cssEscape, findPersona } from "./engine";
import type { Fleet } from "./fleet";

// --- actSelector + cssEscape ---------------------------------------------

describe("actSelector", () => {
  it("builds an act-only selector when intent + subject are absent", () => {
    expect(actSelector({ name: "evaluation.create" })).toBe(
      `[data-act="evaluation.create"]`,
    );
  });

  it("appends data-intent when supplied", () => {
    expect(
      actSelector({ name: "evaluation.transition", intent: "report_drafted" }),
    ).toBe(
      `[data-act="evaluation.transition"][data-intent="report_drafted"]`,
    );
  });

  it("appends data-subject when supplied", () => {
    expect(
      actSelector({
        name: "iep.sign",
        intent: "accept",
        subjectId: "abc-123",
      }),
    ).toBe(
      `[data-act="iep.sign"][data-intent="accept"][data-subject="abc-123"]`,
    );
  });
});

describe("cssEscape", () => {
  it("passes UUID-shaped values through", () => {
    expect(cssEscape("550e8400-e29b-41d4-a716-446655440000")).toBe(
      "550e8400-e29b-41d4-a716-446655440000",
    );
  });

  it("rejects values containing a double-quote", () => {
    expect(() => cssEscape('a"b')).toThrow(/unsafe value/);
  });

  it("rejects values containing a backslash", () => {
    expect(() => cssEscape("a\\b")).toThrow(/unsafe value/);
  });

  it("rejects values containing a closing bracket", () => {
    expect(() => cssEscape("abc]injection")).toThrow(/unsafe value/);
  });
});

// --- findPersona ---------------------------------------------------------

function fleetWithLabels(labels: string[]): Fleet {
  const pages = labels.map((label) => ({
    persona: { label } as never,
    context: undefined as never,
    page: undefined as never,
    consoleErrors: [],
    navigationLog: [],
  }));
  return { browser: undefined as never, pages, close: async () => {} };
}

describe("findPersona", () => {
  it("returns the matching PersonaPage", () => {
    const fleet = fleetWithLabels(["administrator", "case_manager", "guardian"]);
    expect(findPersona(fleet, "case_manager").persona.label).toBe(
      "case_manager",
    );
  });

  it("throws on a typo'd actor label (no silent fallback)", () => {
    const fleet = fleetWithLabels(["administrator", "case_manager"]);
    expect(() => findPersona(fleet, "case_managr")).toThrow(
      /not in the cast/,
    );
  });

  it("lists the loaded cast in the error message", () => {
    const fleet = fleetWithLabels(["administrator", "case_manager"]);
    expect(() => findPersona(fleet, "guardian")).toThrow(
      /administrator, case_manager/,
    );
  });
});
