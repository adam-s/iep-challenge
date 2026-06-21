import { describe, expect, it } from "vitest";
import { evaluateExpression, ExpressionError } from "./index.js";

describe("evaluateExpression — literals + comparisons", () => {
  it("literal true returns true", () => {
    expect(evaluateExpression("true", {})).toBe(true);
  });

  it("number == number", () => {
    expect(evaluateExpression("5 == 5", {})).toBe(true);
    expect(evaluateExpression("5 == 6", {})).toBe(false);
  });

  it("string == string", () => {
    expect(evaluateExpression('"hi" == "hi"', {})).toBe(true);
    expect(evaluateExpression('"hi" == "bye"', {})).toBe(false);
  });

  it("comparison operators (>, <, >=, <=, !=)", () => {
    expect(evaluateExpression("5 > 4", {})).toBe(true);
    expect(evaluateExpression("5 < 4", {})).toBe(false);
    expect(evaluateExpression("5 >= 5", {})).toBe(true);
    expect(evaluateExpression("5 <= 5", {})).toBe(true);
    expect(evaluateExpression("5 != 4", {})).toBe(true);
    expect(evaluateExpression("5 != 5", {})).toBe(false);
  });
});

describe("evaluateExpression — identifiers + dotted paths", () => {
  it("resolves a single identifier", () => {
    expect(evaluateExpression("x == 1", { x: 1 })).toBe(true);
  });

  it("resolves a dotted path", () => {
    expect(
      evaluateExpression("student.age >= 14", { student: { age: 14 } }),
    ).toBe(true);
    expect(
      evaluateExpression("student.age >= 14", { student: { age: 13 } }),
    ).toBe(false);
  });

  it("returns undefined for a path through a missing parent", () => {
    expect(evaluateExpression("missing.thing == 1", {})).toBe(false);
  });
});

describe("evaluateExpression — boolean ops", () => {
  it("&& is short-circuit AND", () => {
    expect(evaluateExpression("true && true", {})).toBe(true);
    expect(evaluateExpression("true && false", {})).toBe(false);
    expect(evaluateExpression("false && true", {})).toBe(false);
  });

  it("|| is OR", () => {
    expect(evaluateExpression("false || true", {})).toBe(true);
    expect(evaluateExpression("false || false", {})).toBe(false);
  });

  it("complex expression with parentheses", () => {
    const ctx = {
      student: { age: 14, partCExited: false },
      config: { transition: { age: 14 } },
    };
    expect(
      evaluateExpression(
        "(student.age >= 14 || student.partCExited == true) && config.transition.age == 14",
        ctx,
      ),
    ).toBe(true);
  });
});

describe("evaluateExpression — errors", () => {
  it("throws on unterminated string", () => {
    expect(() => evaluateExpression('"unterminated', {})).toThrowError(
      ExpressionError,
    );
  });

  it("throws on unexpected character", () => {
    expect(() => evaluateExpression("x @ y", {})).toThrowError(/unexpected/);
  });

  it("throws on missing closing paren", () => {
    expect(() => evaluateExpression("(1 == 1", {})).toThrowError(/expected '\)'/);
  });

  it("throws on dot followed by non-identifier", () => {
    expect(() => evaluateExpression("x.", { x: {} })).toThrowError(
      /identifier after '\.'/,
    );
  });
});
