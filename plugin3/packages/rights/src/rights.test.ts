import { describe, it, expect } from "vitest";
import {
  evaluate,
  policy,
  kindIn,
  all,
  any,
  not,
  equals,
  edge,
  principalId,
  target,
  type Edge,
  type Principal,
} from "./index.js";

const staff: Principal = { id: "u1", kind: "staff" };
const guest: Principal = { id: "u2", kind: "guest" };
const family: Principal = { id: "pat", kind: "family" };

describe("evaluate (3-valued)", () => {
  it("allows when the kind matches, denies otherwise", () => {
    const p = policy("greet", kindIn("staff", "admin"));
    expect(evaluate(p, { principal: staff, target: {} }).allowed).toBe(true);
    expect(evaluate(p, { principal: guest, target: {} }).allowed).toBe(false);
  });

  it("equals over principal/target", () => {
    const p = policy("own", equals(principalId, target("ownerId")));
    expect(evaluate(p, { principal: staff, target: { ownerId: "u1" } }).allowed).toBe(true);
    expect(evaluate(p, { principal: staff, target: { ownerId: "other" } }).allowed).toBe(false);
  });

  it("equals coerces numeric/boolean scalars (not a silent unknown-deny)", () => {
    const num = policy("ver", equals(target("v"), "3"));
    expect(evaluate(num, { principal: staff, target: { v: 3 } }).allowed).toBe(true);
    expect(evaluate(num, { principal: staff, target: { v: 4 } }).allowed).toBe(false);

    const bool = policy("flag", equals(target("ok"), "true"));
    expect(evaluate(bool, { principal: staff, target: { ok: true } }).allowed).toBe(true);
    expect(evaluate(bool, { principal: staff, target: { ok: false } }).allowed).toBe(false);
  });

  it("a non-scalar target value stays undecidable → deny (still fail-closed)", () => {
    const p = policy("obj", equals(target("v"), "x"));
    expect(evaluate(p, { principal: staff, target: { v: {} } }).allowed).toBe(false);
    expect(evaluate(p, { principal: staff, target: { v: null } }).allowed).toBe(false);
  });

  it("FAILS CLOSED when a referenced field is absent (not(unknown) stays unknown)", () => {
    // a denylist phrased as not(equals(...)) must NOT grant when state is missing
    const p = policy("share", not(equals(target("state"), "draft")));
    // present + not draft → allow
    expect(evaluate(p, { principal: staff, target: { state: "final" } }).allowed).toBe(true);
    // present + draft → deny
    expect(evaluate(p, { principal: staff, target: { state: "draft" } }).allowed).toBe(false);
    // ABSENT → undecidable → deny (the red-team fail-open fix)
    const d = evaluate(p, { principal: staff, target: {} });
    expect(d.allowed).toBe(false);
    expect(d.reason).toMatch(/undecidable/);
  });

  it("any: a definite true wins even with an unknown sibling", () => {
    const p = policy("x", any(kindIn("staff"), equals(target("missing"), "z")));
    expect(evaluate(p, { principal: staff, target: {} }).allowed).toBe(true);
  });

  it("all: a definite false dominates an unknown sibling", () => {
    const p = policy("x", all(kindIn("admin"), equals(target("missing"), "z")));
    expect(evaluate(p, { principal: staff, target: {} }).allowed).toBe(false);
  });
});

describe("evaluate — edge predicate (relationship)", () => {
  // family may read a matter only with a GUARDIAN_OF edge to it.
  const guardianOf = policy(
    "matter.read",
    all(kindIn("family"), edge("directory.GUARDIAN_OF", principalId, target("matterId"))),
  );
  const patGuardsM9: ReadonlyArray<Edge> = [
    { predicate: "directory.GUARDIAN_OF", subject: "pat", object: "m-9" },
  ];

  it("allows when the required edge is present in the loaded set", () => {
    const d = evaluate(guardianOf, { principal: family, target: { matterId: "m-9" }, edges: patGuardsM9 });
    expect(d.allowed).toBe(true);
  });

  it("denies (decided false) when edges are loaded but the edge is absent", () => {
    // present-but-empty = "loaded, none matched" → a decided no, not undecidable.
    const d = evaluate(guardianOf, { principal: family, target: { matterId: "m-9" }, edges: [] });
    expect(d.allowed).toBe(false);
    expect(d.reason).not.toMatch(/undecidable/);
  });

  it("denies for the wrong object even if a same-predicate edge exists", () => {
    const d = evaluate(guardianOf, { principal: family, target: { matterId: "m-OTHER" }, edges: patGuardsM9 });
    expect(d.allowed).toBe(false);
  });

  it("denies for the wrong subject (someone else's guardianship)", () => {
    const other: Principal = { id: "not-pat", kind: "family" };
    const d = evaluate(guardianOf, { principal: other, target: { matterId: "m-9" }, edges: patGuardsM9 });
    expect(d.allowed).toBe(false);
  });

  it("denies when subject+object match but the PREDICATE differs", () => {
    const wrongPred: ReadonlyArray<Edge> = [{ predicate: "directory.SIBLING_OF", subject: "pat", object: "m-9" }];
    const d = evaluate(guardianOf, { principal: family, target: { matterId: "m-9" }, edges: wrongPred });
    expect(d.allowed).toBe(false); // guards the e.predicate === ... conjunct
  });

  it("kind gate dominates a satisfied edge: a non-family principal WITH a matching edge is denied", () => {
    // The edge is satisfied, but all(kindIn("family"), …) must still deny a
    // staff principal — proves the kind gate isn't bypassed by a stray edge.
    const staffWithEdge: ReadonlyArray<Edge> = [
      { predicate: "directory.GUARDIAN_OF", subject: "casey", object: "m-9" },
    ];
    const d = evaluate(guardianOf, { principal: { id: "casey", kind: "staff" }, target: { matterId: "m-9" }, edges: staffWithEdge });
    expect(d.allowed).toBe(false);
  });

  it("an admin OR-branch grants even when the edge sibling is undecidable (edges unloaded)", () => {
    const adminOrGuardian = policy(
      "matter.read",
      any(kindIn("administrator"), edge("directory.GUARDIAN_OF", principalId, target("matterId"))),
    );
    const admin: Principal = { id: "a1", kind: "administrator" };
    // No edges loaded → the edge() sibling is unknown, but the admin true wins.
    expect(evaluate(adminOrGuardian, { principal: admin, target: { matterId: "m-9" } }).allowed).toBe(true);
  });

  it("FAILS CLOSED when edges were not loaded (undefined → undecidable, not a silent false)", () => {
    // The critical invariant: a caller that forgot to load edges must DENY
    // with an undecidable reason, never accidentally pass a not(edge(...)).
    const d = evaluate(guardianOf, { principal: family, target: { matterId: "m-9" } });
    expect(d.allowed).toBe(false);
    expect(d.reason).toMatch(/undecidable/);
  });

  it("is undecidable when the object reference is missing (even with edges loaded)", () => {
    const d = evaluate(guardianOf, { principal: family, target: {}, edges: patGuardsM9 });
    expect(d.allowed).toBe(false);
    expect(d.reason).toMatch(/undecidable/);
  });

  it("not(edge) stays undecidable when edges are unloaded (no fail-open denylist)", () => {
    // A denylist phrased as not(edge(...)) must NOT grant when edges are missing.
    const blocked = policy("x", not(edge("blocked.FROM", principalId, target("roomId"))));
    expect(evaluate(blocked, { principal: staff, target: { roomId: "r1" } }).allowed).toBe(false);
    // edges loaded + edge absent → not(false) = allow
    expect(evaluate(blocked, { principal: staff, target: { roomId: "r1" }, edges: [] }).allowed).toBe(true);
  });

  it("supports literal-string endpoints (not only Refs)", () => {
    const p = policy("lit", edge("X", "a", "b"));
    expect(evaluate(p, { principal: staff, target: {}, edges: [{ predicate: "X", subject: "a", object: "b" }] }).allowed).toBe(
      true,
    );
    expect(evaluate(p, { principal: staff, target: {}, edges: [] }).allowed).toBe(false);
  });
});
