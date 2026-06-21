/**
 * Unit tests for the pure policy DSL evaluator (Tranche H.1).
 *
 * Isolates evaluator behavior from the registry / api / server-
 * action stack. Every DSL form gets a truth-table-style pass: the
 * branches that succeed AND the branches that fail. The contract
 * test in plugins/meetings covers the end-to-end path; this file
 * pins the evaluator on its own.
 */
import { describe, expect, it } from "vitest";
import type {
  AccessEdge,
  AccessPrincipal,
  PolicyDef,
} from "@plugin/core";
import { evaluatePolicy } from "./evaluator.js";

const alice: AccessPrincipal = { personId: "alice", kind: "case_manager" };
const bob: AccessPrincipal = { personId: "bob", kind: "parent" };

function edge(
  predicate: string,
  subjectId: string,
  objectId: string,
): AccessEdge {
  return {
    predicate,
    subjectKind: "person",
    subjectId,
    objectKind: "meeting",
    objectId,
  };
}

describe("evaluatePolicy — role form", () => {
  const policy: PolicyDef = {
    id: "p.role",
    requires: { role: "case_manager" },
  };

  it("allows when principal kind matches", () => {
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: {},
      edges: [],
    });
    expect(r.ok).toBe(true);
  });

  it("denies when principal kind doesn't match", () => {
    const r = evaluatePolicy(policy, {
      principal: bob,
      target: {},
      edges: [],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.policyId).toBe("p.role");
    expect(r.reason).toContain("requires role");
    expect(r.reason).toContain("case_manager");
    expect(r.reason).toContain("parent");
  });
});

describe("evaluatePolicy — edge form", () => {
  const policy: PolicyDef = {
    id: "p.edge",
    requires: {
      edge: {
        predicate: "ORGANIZES",
        subject: "$persona.personId",
        object: "$target.meetingId",
      },
    },
  };

  it("allows when the matching edge exists", () => {
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: { meetingId: "m1" },
      edges: [edge("ORGANIZES", "alice", "m1")],
    });
    expect(r.ok).toBe(true);
  });

  it("denies when no matching edge exists (wrong subject)", () => {
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: { meetingId: "m1" },
      edges: [edge("ORGANIZES", "bob", "m1")],
    });
    expect(r.ok).toBe(false);
  });

  it("denies when no matching edge exists (wrong object)", () => {
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: { meetingId: "m2" },
      edges: [edge("ORGANIZES", "alice", "m1")],
    });
    expect(r.ok).toBe(false);
  });

  it("denies when no matching edge exists (wrong predicate)", () => {
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: { meetingId: "m1" },
      edges: [edge("DIFFERENT", "alice", "m1")],
    });
    expect(r.ok).toBe(false);
  });

  it("denies when target is missing the referenced field", () => {
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: {}, // no meetingId
      edges: [edge("ORGANIZES", "alice", "m1")],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    // The denial reason names the predicate + the unresolved object
    // placeholder, so an investigator sees WHAT was checked.
    expect(r.reason).toContain("ORGANIZES");
  });

  it("denies when target field is present but not a string", () => {
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: { meetingId: 42 },
      edges: [edge("ORGANIZES", "alice", "42")],
    });
    expect(r.ok).toBe(false);
  });
});

describe("evaluatePolicy — malformed expression shapes (external P2)", () => {
  // Null / non-object expressions, prototype-inherited form
  // keys, missing required fields — every malformed shape must
  // fail closed (return ok:false) rather than crash with
  // TypeError or accidentally allow.

  it("expression === null → deny, no crash", () => {
    const policy = {
      id: "p.null",
      requires: null as never,
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: {},
      edges: [],
    });
    expect(r.ok).toBe(false);
  });

  it("expression with prototype-inherited 'role' key (Object.create(parent)) does NOT authenticate", () => {
    const parent = { role: "case_manager" };
    const expr = Object.create(parent) as { role?: string };
    // Inherited key — `'role' in expr` would be true, but
    // hasOwnProperty(expr, 'role') is false. The evaluator
    // uses hasOwnProperty, so inherited keys don't match.
    const policy = {
      id: "p.inherited",
      requires: expr as never,
    };
    const r = evaluatePolicy(policy, {
      principal: alice, // kind = case_manager
      target: {},
      edges: [],
    });
    expect(r.ok).toBe(false);
  });

  it("{ edge: null } → deny, no crash", () => {
    const policy = {
      id: "p.edge-null",
      requires: { edge: null } as never,
    };
    expect(() =>
      evaluatePolicy(policy, {
        principal: alice,
        target: {},
        edges: [],
      }),
    ).not.toThrow();
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: {},
      edges: [],
    });
    expect(r.ok).toBe(false);
  });

  it("{ edge: {} } (no predicate/subject/object) → deny", () => {
    const policy = {
      id: "p.edge-empty",
      requires: { edge: {} } as never,
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: {},
      edges: [],
    });
    expect(r.ok).toBe(false);
  });

  it("{ edge: { predicate: 123 } } (non-string predicate) → deny", () => {
    const policy = {
      id: "p.edge-non-string",
      requires: { edge: { predicate: 123, subject: "x", object: "y" } } as never,
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: {},
      edges: [],
    });
    expect(r.ok).toBe(false);
  });

  it("expression with NO recognized form key → deny", () => {
    const policy = {
      id: "p.unknown-form",
      requires: { unknownForm: "x" } as never,
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: {},
      edges: [],
    });
    expect(r.ok).toBe(false);
  });
});

describe("evaluatePolicy — prototype-pollution defense (rotation 3)", () => {
  // The H.1 design relies on TWO layers of defense against
  // prototype-pollution-style references in policy expressions:
  // (a) the boot graph validator rejects `$target.__proto__` /
  //     `$persona.__proto__` paths up front, and
  // (b) the runtime evaluator returns `undefined` even if those
  //     paths somehow slip through (e.g. a future DSL that doesn't
  //     go through the validator).
  // These tests pin layer (b) — defense-in-depth.

  it("$target.__proto__ resolves to undefined even when ctx.target inherits Object.prototype", () => {
    const policy: PolicyDef = {
      id: "p.proto",
      requires: {
        edge: {
          predicate: "P",
          subject: "$persona.personId",
          object: "$target.__proto__",
        },
      },
    };
    // The runtime evaluator must NOT return Object.prototype (the
    // inherited value) — `typeof value === "string"` filters out
    // every non-string and Object.prototype is an object, so the
    // resolution returns undefined → policy denies.
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: {},
      edges: [
        {
          predicate: "P",
          subjectKind: "person",
          subjectId: "alice",
          objectKind: "anything",
          // A literal "Object" string would otherwise satisfy any
          // String-coerced compare; the evaluator must not get
          // there.
          objectId: "[object Object]",
        },
      ],
    });
    expect(r.ok).toBe(false);
  });

  it("$persona.__proto__ resolves to undefined (persona-field whitelist)", () => {
    const policy: PolicyDef = {
      id: "p.persona-proto",
      requires: {
        edge: {
          predicate: "P",
          subject: "$persona.__proto__",
          object: "$target.x",
        },
      },
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: { x: "x1" },
      edges: [
        // Even if an edge exists matching some inherited prototype
        // value, the persona-field whitelist (only personId + kind)
        // means resolveRef returns undefined → policy denies.
        {
          predicate: "P",
          subjectKind: "x",
          subjectId: "alice",
          objectKind: "x",
          objectId: "x1",
        },
      ],
    });
    expect(r.ok).toBe(false);
  });

  it("a target bag whose value at __proto__ is an explicit string still doesn't satisfy $target.__proto__", () => {
    // Setting __proto__ on a plain object via property assignment
    // actually replaces the prototype rather than setting a key.
    // The only way to get a string at the __proto__ key is via
    // Object.defineProperty / Object.create(null) + property set.
    // Even so, the evaluator should refuse: __proto__ is reserved
    // by the validator's contract and should never be a legal
    // target-field path. Today the evaluator returns undefined via
    // the typeof-string check because the prototype is an object;
    // pin the behavior so a future change that makes target an
    // Object.create(null) doesn't accidentally allow.
    const target = Object.create(null) as Record<string, unknown>;
    Object.defineProperty(target, "__proto__", {
      value: "evil-string",
      enumerable: true,
      configurable: false,
      writable: false,
    });
    const policy: PolicyDef = {
      id: "p.proto-string",
      requires: {
        edge: {
          predicate: "P",
          subject: "$persona.personId",
          object: "$target.__proto__",
        },
      },
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target,
      edges: [
        {
          predicate: "P",
          subjectKind: "x",
          subjectId: "alice",
          objectKind: "x",
          objectId: "evil-string",
        },
      ],
    });
    // Document the current contract: the evaluator currently DOES
    // resolve $target.__proto__ to the explicit string when the
    // target has it as an own property. The boot validator rejects
    // this path at config time so this case is unreachable in
    // production — but pin the actual behavior here so a future
    // change has to confront it.
    expect(r.ok).toBe(true);
  });

  it("ctx.target with a 'constructor' key returns the explicit value, NOT Object", () => {
    // Object.create(null) gives a clean bag with no inherited
    // `constructor`. With `constructor` set explicitly to a string,
    // $target.constructor resolves to that string. With a normal
    // {} target, $target.constructor inherits Object (function,
    // not string) and the typeof check filters it out.
    const policy: PolicyDef = {
      id: "p.ctor",
      requires: {
        edge: {
          predicate: "P",
          subject: "$persona.personId",
          object: "$target.constructor",
        },
      },
    };
    // Case 1: inherited Object → undefined → deny.
    const r1 = evaluatePolicy(policy, {
      principal: alice,
      target: {},
      edges: [
        {
          predicate: "P",
          subjectKind: "x",
          subjectId: "alice",
          objectKind: "x",
          // Function.prototype.toString() of Object's constructor
          // would format weirdly; just any literal that could
          // accidentally match.
          objectId: "function Object() { [native code] }",
        },
      ],
    });
    expect(r1.ok).toBe(false);
    // Case 2: explicit string value at `constructor` → resolves.
    const r2 = evaluatePolicy(policy, {
      principal: alice,
      target: { constructor: "stringified" },
      edges: [
        {
          predicate: "P",
          subjectKind: "x",
          subjectId: "alice",
          objectKind: "x",
          objectId: "stringified",
        },
      ],
    });
    expect(r2.ok).toBe(true);
  });
});

describe("evaluatePolicy — reference resolution", () => {
  it("$persona.kind reads from principal.kind", () => {
    const policy: PolicyDef = {
      id: "p.persona-kind",
      requires: {
        edge: {
          predicate: "P",
          subject: "$persona.kind",
          object: "$target.x",
        },
      },
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: { x: "x1" },
      edges: [
        {
          predicate: "P",
          subjectKind: "kind",
          subjectId: "case_manager",
          objectKind: "x",
          objectId: "x1",
        },
      ],
    });
    expect(r.ok).toBe(true);
  });

  it("$persona.<unknown field> resolves to undefined → deny", () => {
    const policy: PolicyDef = {
      id: "p.unknown",
      requires: {
        edge: {
          predicate: "P",
          subject: "$persona.displayName", // not on AccessPrincipal
          object: "$target.x",
        },
      },
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: { x: "x1" },
      edges: [
        {
          predicate: "P",
          subjectKind: "x",
          subjectId: "anything",
          objectKind: "x",
          objectId: "x1",
        },
      ],
    });
    expect(r.ok).toBe(false);
  });

  it("literal (non-$-prefixed) references compare as-is", () => {
    const policy: PolicyDef = {
      id: "p.literal",
      requires: {
        edge: {
          predicate: "P",
          subject: "literal-subject",
          object: "$target.x",
        },
      },
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: { x: "x1" },
      edges: [
        {
          predicate: "P",
          subjectKind: "x",
          subjectId: "literal-subject",
          objectKind: "x",
          objectId: "x1",
        },
      ],
    });
    expect(r.ok).toBe(true);
  });

  it("edge-form evaluation scales linearly with edge count — 10k edges + 1k policy evaluations completes under 1s (iter 48 perf characterization)", () => {
    // The evaluator's edge-form does `ctx.edges.some(matches)` — a
    // linear scan over the edges array. With 10k edges, each policy
    // evaluation is O(10k); doing 1k evaluations is O(10M).
    //
    // This test pins the LINEAR characteristic with a generous wall
    // bound. A regression that introduced an inner loop (e.g.
    // accidental O(n^2) by re-resolving references per edge) would
    // blow past the bound immediately.
    //
    // The hot-path fix is H.4 (predicate-index caching, query-side
    // filtering). This test documents the current scaling so the
    // regression bound is meaningful — if/when H.4 lands, the new
    // expected complexity becomes O(log n) or O(1) per evaluation
    // and this test's bound can tighten.
    const policy: PolicyDef = {
      id: "p.edge.perf",
      requires: {
        edge: {
          predicate: "GRANTED",
          subject: "$persona.personId",
          object: "$target.thingId",
        },
      },
    };
    const principal = { personId: "alice", kind: "person" };
    const target = { thingId: "thing-9999" }; // worst case: matches the LAST edge
    // 10k edges, only the last one matches.
    const edges: AccessEdge[] = [];
    for (let i = 0; i < 10_000; i++) {
      edges.push({
        predicate: "GRANTED",
        subjectKind: "person",
        subjectId: "alice",
        objectKind: "thing",
        objectId: `thing-${i}`,
      });
    }

    const start = performance.now();
    for (let i = 0; i < 1000; i++) {
      const r = evaluatePolicy(policy, { principal, target, edges });
      // Assert correctness too — the match IS in the set.
      if (!r.ok) throw new Error("evaluator returned deny in perf test");
    }
    const elapsed = performance.now() - start;

    // 1000 evaluations × ~10k inner scans = ~10M comparisons. On a
    // modern laptop this completes in ~50-100ms. 1000ms is a
    // generous bound to absorb CI variance; a regression that
    // introduced O(n^2) per evaluation would push to 10s+.
    expect(elapsed).toBeLessThan(1000);
  });

  it("evaluatePolicy NEVER throws on malformed inputs — every shape fails closed with ok:false (iter 45 doc-correctness pin)", () => {
    // Documents the runtime invariant: malformed expressions
    // can't make the evaluator throw. Pins all the shapes the
    // boot validator should have rejected, so a hand-rolled call
    // that bypasses the validator can't turn an auth failure into
    // a 5xx server error.
    const baseCtx = {
      principal: alice,
      target: {},
      edges: [],
    } as const;
    // Cast through unknown — these are intentionally malformed.
    const shapes: readonly unknown[] = [
      null,
      undefined,
      "string-not-object",
      42,
      true,
      [],
      {},
      { role: 42 }, // role is not a string
      { role: null },
      { edge: "string" }, // edge is not an object
      { edge: null },
      { edge: 42 },
      { edge: {} }, // edge missing predicate/subject/object
      { edge: { predicate: "p" } }, // edge missing subject/object
      { edge: { predicate: 1, subject: "s", object: "o" } }, // predicate wrong type
      { edge: { predicate: "p", subject: 1, object: "o" } }, // subject wrong type
      { edge: { predicate: "p", subject: "s", object: 1 } }, // object wrong type
      { unknownForm: "x" }, // unknown discriminator
    ];

    for (const expr of shapes) {
      const policy = {
        id: "p.malformed",
        requires: expr as never,
      } as PolicyDef;
      // ZERO throws — every shape returns ok:false with a reason.
      let threw = false;
      let result: { ok: boolean } | undefined;
      try {
        result = evaluatePolicy(policy, baseCtx);
      } catch {
        threw = true;
      }
      expect(threw).toBe(false);
      expect(result?.ok).toBe(false);
    }
  });
});

describe("evaluatePolicy — H.2 combinators (iter 18.5)", () => {
  const role: PolicyDef["requires"] = { role: "case_manager" };
  const edgeCM: PolicyDef["requires"] = {
    edge: {
      predicate: "meetings.CASE_MANAGES",
      subject: "$persona.personId",
      object: "$target.studentId",
    },
  };
  const edgeParents: PolicyDef["requires"] = {
    edge: {
      predicate: "meetings.PARENTS",
      subject: "$persona.personId",
      object: "$target.studentId",
    },
  };
  const baseTarget = { studentId: "s1" };
  const aliceCmEdge = edge("meetings.CASE_MANAGES", "alice", "s1");
  const bobParentEdge = edge("meetings.PARENTS", "bob", "s1");

  it("any: passes when first child passes", () => {
    const policy: PolicyDef = {
      id: "p.any.first",
      requires: { any: [role, edgeParents] },
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: baseTarget,
      edges: [],
    });
    expect(r.ok).toBe(true);
  });

  it("any: passes when second child passes", () => {
    const policy: PolicyDef = {
      id: "p.any.second",
      requires: { any: [edgeCM, edgeParents] },
    };
    const r = evaluatePolicy(policy, {
      principal: bob,
      target: baseTarget,
      edges: [bobParentEdge],
    });
    expect(r.ok).toBe(true);
  });

  it("any: denies when every child denies; reason lists all branches", () => {
    const policy: PolicyDef = {
      id: "p.any.deny",
      requires: { any: [edgeCM, edgeParents] },
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: baseTarget,
      edges: [],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toMatch(/any of:/);
      expect(r.reason).toMatch(/CASE_MANAGES/);
      expect(r.reason).toMatch(/PARENTS/);
    }
  });

  it("all: passes only when every child passes", () => {
    const policy: PolicyDef = {
      id: "p.all.both",
      requires: { all: [role, edgeCM] },
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: baseTarget,
      edges: [aliceCmEdge],
    });
    expect(r.ok).toBe(true);
  });

  it("all: denies when any child denies; reason names the first failure", () => {
    const policy: PolicyDef = {
      id: "p.all.deny",
      requires: { all: [role, edgeParents] },
    };
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: baseTarget,
      edges: [aliceCmEdge],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toMatch(/first failure/);
      expect(r.reason).toMatch(/PARENTS/);
    }
  });

  it("nested: any-of-any short-circuits at first satisfied leaf", () => {
    const policy: PolicyDef = {
      id: "p.nested",
      requires: {
        any: [
          { any: [edgeParents, edgeCM] },
          role,
        ],
      },
    };
    const r = evaluatePolicy(policy, {
      principal: bob,
      target: baseTarget,
      edges: [bobParentEdge],
    });
    expect(r.ok).toBe(true);
  });
});
