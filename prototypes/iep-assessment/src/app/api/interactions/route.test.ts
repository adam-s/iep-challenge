// Unit tests for the /api/interactions request schema. The route handler's
// DB-side validation (goal.measurementType match, providerId fallback) is
// covered by the curl-based smoke checks in the verification section of the
// Stage 2 plan; these tests cover the wire-format validation only.

import { describe, expect, it } from "vitest";
import { requestSchema } from "./route";

// Real UUIDv4 values — Zod 4's .uuid() validates the version + variant bits.
const VALID_UUID_A = "a47a35e0-41f4-4851-8028-c450dcf41fe6";
const VALID_UUID_B = "01a7777c-6e57-40ec-8682-f1d4e7a4fb10";

describe("POST /api/interactions — requestSchema", () => {
  it("accepts a valid percent payload", () => {
    const ok = requestSchema.safeParse({
      studentId: VALID_UUID_A,
      goalId: VALID_UUID_B,
      promptLevel: "verbal",
      result: { kind: "percent", trialsCorrect: 4, trialsTotal: 5 },
    });
    expect(ok.success).toBe(true);
  });

  it("accepts a valid interval payload", () => {
    const ok = requestSchema.safeParse({
      studentId: VALID_UUID_A,
      goalId: VALID_UUID_B,
      promptLevel: "independent",
      result: { kind: "interval", method: "WI", observed: 6, total: 10 },
      metadata: {
        intervalRecording: {
          method: "WI",
          intervalCount: 10,
          observationLengthMin: 20,
          cells: Array.from({ length: 10 }, (_, i) => ({
            index: i + 1,
            observed: i < 6,
          })),
        },
      },
    });
    expect(ok.success).toBe(true);
  });

  it("rejects ABC payload missing the load-bearing 'effect' field", () => {
    const r = requestSchema.safeParse({
      studentId: VALID_UUID_A,
      goalId: VALID_UUID_B,
      promptLevel: "verbal",
      result: { kind: "frequency", count: 2 },
      metadata: {
        abc: {
          antecedent: "a",
          behavior: "b",
          consequence: "c",
        },
      },
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const path = r.error.issues[0].path.join(".");
      expect(path).toContain("effect");
    }
  });

  it("accepts ABC payload when effect is present", () => {
    const r = requestSchema.safeParse({
      studentId: VALID_UUID_A,
      goalId: VALID_UUID_B,
      promptLevel: "verbal",
      result: { kind: "frequency", count: 2 },
      metadata: {
        abc: {
          antecedent: "a",
          behavior: "b",
          consequence: "c",
          effect: "behavior decreased",
        },
        behaviorFunction: "escape from task",
      },
    });
    expect(r.success).toBe(true);
  });

  it("rejects an interval payload with observed > total", () => {
    const r = requestSchema.safeParse({
      studentId: VALID_UUID_A,
      goalId: VALID_UUID_B,
      promptLevel: "verbal",
      result: { kind: "interval", method: "PI", observed: 11, total: 10 },
    });
    expect(r.success).toBe(false);
  });

  it("rejects an unknown promptLevel", () => {
    const r = requestSchema.safeParse({
      studentId: VALID_UUID_A,
      goalId: VALID_UUID_B,
      promptLevel: "telepathic",
      result: { kind: "frequency", count: 1 },
    });
    expect(r.success).toBe(false);
  });

  it("defaults groupSize to 1 when omitted", () => {
    const r = requestSchema.safeParse({
      studentId: VALID_UUID_A,
      goalId: VALID_UUID_B,
      promptLevel: "verbal",
      result: { kind: "frequency", count: 1 },
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.groupSize).toBe(1);
  });

  it("rejects an interval payload whose result.observed disagrees with metadata.intervalRecording.cells", () => {
    const r = requestSchema.safeParse({
      studentId: VALID_UUID_A,
      goalId: VALID_UUID_B,
      promptLevel: "independent",
      result: { kind: "interval", method: "WI", observed: 6, total: 10 },
      metadata: {
        intervalRecording: {
          method: "WI",
          intervalCount: 10,
          observationLengthMin: 20,
          // Only 4 cells observed, but result.observed claims 6.
          cells: Array.from({ length: 10 }, (_, i) => ({
            index: i + 1,
            observed: i < 4,
          })),
        },
      },
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0].message).toContain("intervalRecording");
    }
  });

  it("accepts an interval payload when result and metadata agree", () => {
    const r = requestSchema.safeParse({
      studentId: VALID_UUID_A,
      goalId: VALID_UUID_B,
      promptLevel: "independent",
      result: { kind: "interval", method: "WI", observed: 6, total: 10 },
      metadata: {
        intervalRecording: {
          method: "WI",
          intervalCount: 10,
          observationLengthMin: 20,
          cells: Array.from({ length: 10 }, (_, i) => ({
            index: i + 1,
            observed: i < 6,
          })),
        },
      },
    });
    expect(r.success).toBe(true);
  });
});
