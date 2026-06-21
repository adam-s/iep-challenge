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
      target: {}, 
      edges: [edge("ORGANIZES", "alice", "m1")],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;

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

    
    const policy = {
      id: "p.inherited",
      requires: expr as never,
    };
    const r = evaluatePolicy(policy, {
      principal: alice, 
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

    
    
    const r = evaluatePolicy(policy, {
      principal: alice,
      target: {},
      edges: [
        {
          predicate: "P",
          subjectKind: "person",
          subjectId: "alice",
          objectKind: "anything",

          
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

  it("$target.__proto__ resolves an explicit OWN-property string to its value (like any field — same as the 'constructor' case below; resolveRef does not special-case dangerous keys)", () => {

    

    

    
    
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

    

    
    expect(r.ok).toBe(true);
  });

  it("ctx.target with a 'constructor' key returns the explicit value, NOT Object", () => {

    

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
    
    const r1 = evaluatePolicy(policy, {
      principal: alice,
      target: {},
      edges: [
        {
          predicate: "P",
          subjectKind: "x",
          subjectId: "alice",
          objectKind: "x",

          
          objectId: "function Object() { [native code] }",
        },
      ],
    });
    expect(r1.ok).toBe(false);
    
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
          subject: "$persona.displayName", 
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
    const target = { thingId: "thing-9999" }; 
    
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
      
      if (!r.ok) throw new Error("evaluator returned deny in perf test");
    }
    const elapsed = performance.now() - start;

    

    expect(elapsed).toBeLessThan(1000);
  });

  it("evaluatePolicy NEVER throws on malformed inputs — every shape fails closed with ok:false (iter 45 doc-correctness pin)", () => {

    

    const baseCtx = {
      principal: alice,
      target: {},
      edges: [],
    } as const;
    
    const shapes: readonly unknown[] = [
      null,
      undefined,
      "string-not-object",
      42,
      true,
      [],
      {},
      { role: 42 }, 
      { role: null },
      { edge: "string" }, 
      { edge: null },
      { edge: 42 },
      { edge: {} }, 
      { edge: { predicate: "p" } }, 
      { edge: { predicate: 1, subject: "s", object: "o" } }, 
      { edge: { predicate: "p", subject: 1, object: "o" } }, 
      { edge: { predicate: "p", subject: "s", object: 1 } }, 
      { unknownForm: "x" }, 
    ];

    for (const expr of shapes) {
      const policy = {
        id: "p.malformed",
        requires: expr as never,
      } as PolicyDef;
      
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

describe("evaluatePolicy — fail-closed on absent fields (Kleene three-valued)", () => {
  // The pre-share denylist shape: "family may read unless the doc is a
  // draft". When $target.state is ABSENT, the inner equals is undecidable;
  // a boolean engine returned false → not(false) → GRANT (fail-OPEN, the
  // bug). Three-valued: equals → unknown → not(unknown) → unknown → DENY.
  const draftDenylist: PolicyDef = {
    id: "test.notDraft",
    requires: {
      not: { equals: { left: "$target.state", right: "draft" } },
    },
  };

  it("not(equals) over an ABSENT field denies (was the fail-open grant)", () => {
    const r = evaluatePolicy(draftDenylist, {
      principal: bob,
      target: {}, // no state
      edges: [],
    });
    expect(r.ok).toBe(false);
  });

  it("not(equals) over a PRESENT, non-matching field still grants", () => {
    const r = evaluatePolicy(draftDenylist, {
      principal: bob,
      target: { state: "finalized" },
      edges: [],
    });
    expect(r.ok).toBe(true);
  });

  it("not(equals) over a PRESENT, matching field denies (the real exclusion)", () => {
    const r = evaluatePolicy(draftDenylist, {
      principal: bob,
      target: { state: "draft" },
      edges: [],
    });
    expect(r.ok).toBe(false);
  });

  it("positive allowlist over an absent field denies (fail-closed, unchanged)", () => {
    const allowlist: PolicyDef = {
      id: "test.allowlist",
      requires: {
        any: [
          { equals: { left: "$target.state", right: "finalized" } },
          { equals: { left: "$target.state", right: "active" } },
        ],
      },
    };
    expect(
      evaluatePolicy(allowlist, { principal: bob, target: {}, edges: [] }).ok,
    ).toBe(false);
    expect(
      evaluatePolicy(allowlist, {
        principal: bob,
        target: { state: "finalized" },
        edges: [],
      }).ok,
    ).toBe(true);
  });

  it("a definite true in an `any` wins even when a sibling branch is undecidable", () => {
    // role:parent is decidably true; the equals branch is unknown (no
    // state). Kleene OR: true dominates unknown → grant preserved.
    const policy: PolicyDef = {
      id: "test.anyTrueWins",
      requires: {
        any: [
          { role: "parent" },
          { equals: { left: "$target.state", right: "finalized" } },
        ],
      },
    };
    expect(
      evaluatePolicy(policy, { principal: bob, target: {}, edges: [] }).ok,
    ).toBe(true);
  });
});
