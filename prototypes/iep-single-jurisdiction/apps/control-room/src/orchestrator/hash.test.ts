import { describe, expect, it } from "vitest";
import type { DerivedView } from "./derive";
import { hashDerived } from "./hash";

// hashDerived is the gate function for Phase 1B's "skip render when
// nothing the persona can see changed." These tests pin its contract:
//
//   1. Identical content → identical hash (deterministic).
//   2. Different content → different hash (with reasonable confidence).
//   3. Array-order differences must not affect the hash (canonicalized).
//   4. Object-key order must not affect the hash (canonicalized).
//
// A regression on any of these turns the journey loop into either
// a non-terminating snapshot factory or a false-negative oracle.

function empty(): DerivedView {
  return {
    queue: [],
    badges: [],
    visibleStudents: [],
    auditSlice: [],
    decisionsAvailable: [],
  };
}

describe("hashDerived", () => {
  it("is deterministic for the empty view", () => {
    expect(hashDerived(empty())).toBe(hashDerived(empty()));
  });

  it("differs when the queue gains an item", () => {
    const a = empty();
    const b: DerivedView = {
      ...empty(),
      queue: [
        { queueKind: "evaluation-consent_pending", subjectId: "e1", label: "x" },
      ],
    };
    expect(hashDerived(a)).not.toBe(hashDerived(b));
  });

  it("matches when queue items are the same set but a different order", () => {
    const a: DerivedView = {
      ...empty(),
      queue: [
        { queueKind: "evaluation-consent_pending", subjectId: "e1", label: "x" },
        { queueKind: "evaluation-report_drafted", subjectId: "e2", label: "y" },
      ],
    };
    const b: DerivedView = {
      ...empty(),
      queue: [
        { queueKind: "evaluation-report_drafted", subjectId: "e2", label: "y" },
        { queueKind: "evaluation-consent_pending", subjectId: "e1", label: "x" },
      ],
    };
    expect(hashDerived(a)).toBe(hashDerived(b));
  });

  it("matches when object-key order differs but content is identical", () => {
    // Construct two queue items with keys in different insertion order.
    const item1 = { queueKind: "pwn-pending", subjectId: "p1", label: "draft" };
    const item2 = { label: "draft", subjectId: "p1", queueKind: "pwn-pending" };
    const a: DerivedView = { ...empty(), queue: [item1] };
    const b: DerivedView = { ...empty(), queue: [item2] };
    expect(hashDerived(a)).toBe(hashDerived(b));
  });

  it("differs when one badge changes subjectId", () => {
    const a: DerivedView = {
      ...empty(),
      badges: [{ badgeKind: "reed-captured", subjectId: "e1" }],
    };
    const b: DerivedView = {
      ...empty(),
      badges: [{ badgeKind: "reed-captured", subjectId: "e2" }],
    };
    expect(hashDerived(a)).not.toBe(hashDerived(b));
  });

  it("returns a 16-hex-char string", () => {
    const h = hashDerived(empty());
    expect(h).toMatch(/^[0-9a-f]{16}$/);
  });
});
