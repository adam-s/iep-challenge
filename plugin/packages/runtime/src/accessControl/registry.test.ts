/**
 * Unit tests for AccessControlRegistry.fromPlugins (Tranche H.1).
 *
 * The registry's job is purely aggregation — collect contributions
 * from every plugin manifest, record duplicates without silently
 * deduping, expose inventory + contributor-of-id lookups. Boot
 * violations are surfaced by the validator (separate file); the
 * registry just stores enough information for the validator to
 * make those decisions.
 */
import { describe, expect, it } from "vitest";
import { definePlugin, type Plugin } from "@plugin/core";
import { AccessControlRegistry } from "./registry.js";

function plugin(
  id: string,
  accessControl: Plugin["contributes"]["accessControl"],
): Plugin {
  return definePlugin({
    id,
    version: "0",
    contributes:
      accessControl !== undefined
        ? { accessControl }
        : {},
  });
}

describe("AccessControlRegistry.fromPlugins — accumulation", () => {
  it("merges contributions across plugins", () => {
    const a = plugin("a", {
      nodeKinds: [{ id: "person" }],
      predicates: [{ id: "a.P", subjectKind: "person", objectKind: "thing" }],
    });
    const b = plugin("b", {
      nodeKinds: [{ id: "thing" }],
      policies: [
        {
          id: "b.act",
          requires: {
            edge: {
              predicate: "a.P",
              subject: "$persona.personId",
              object: "$target.x",
            },
          },
        },
      ],
    });
    const r = AccessControlRegistry.fromPlugins([a, b]);
    expect(r.hasNodeKind("person")).toBe(true);
    expect(r.hasNodeKind("thing")).toBe(true);
    expect(r.predicate("a.P")?.subjectKind).toBe("person");
    expect(r.policy("b.act")?.id).toBe("b.act");
    expect(r.contributorOfPredicate("a.P")).toBe("a");
    expect(r.contributorOfPolicy("b.act")).toBe("b");
  });

  it("plugins without accessControl contribute nothing", () => {
    const empty = definePlugin({ id: "empty", version: "0", contributes: {} });
    const r = AccessControlRegistry.fromPlugins([empty]);
    expect(r.predicates()).toEqual([]);
    expect(r.policies()).toEqual([]);
    expect(r.projections()).toEqual([]);
    expect(r.duplicates()).toEqual([]);
  });

  it("inventory() returns id + contributor pairs deterministically", () => {
    const a = plugin("a", {
      nodeKinds: [{ id: "person" }, { id: "meeting" }],
      predicates: [
        { id: "a.X", subjectKind: "person", objectKind: "meeting" },
      ],
    });
    const inv = AccessControlRegistry.fromPlugins([a]).inventory();
    expect(inv.nodeKinds).toEqual([
      ["person", "a"],
      ["meeting", "a"],
    ]);
    expect(inv.predicates).toEqual([["a.X", "a"]]);
  });
});

describe("AccessControlRegistry.fromPlugins — duplicate detection (H1)", () => {
  it("records cross-plugin duplicate predicate id", () => {
    const a = plugin("a", {
      predicates: [{ id: "P", subjectKind: "s", objectKind: "o" }],
    });
    const b = plugin("b", {
      predicates: [{ id: "P", subjectKind: "s", objectKind: "o" }],
    });
    const r = AccessControlRegistry.fromPlugins([a, b]);
    const dups = r.duplicates();
    expect(dups).toHaveLength(1);
    expect(dups[0]).toMatchObject({
      kind: "predicate",
      id: "P",
      firstOwner: "a",
      secondOwner: "b",
    });
    // The first contributor wins for lookups.
    expect(r.contributorOfPredicate("P")).toBe("a");
  });

  it("records single-plugin duplicate (same plugin declares twice)", () => {
    const a = plugin("a", {
      nodeKinds: [{ id: "person" }, { id: "person" }],
    });
    const r = AccessControlRegistry.fromPlugins([a]);
    const dups = r.duplicates();
    expect(dups).toHaveLength(1);
    expect(dups[0]).toMatchObject({
      kind: "nodeKind",
      id: "person",
      firstOwner: "a",
      secondOwner: "a",
    });
  });

  it("records duplicates per kind independently", () => {
    const a = plugin("a", {
      personaKinds: [{ id: "admin" }],
      predicates: [{ id: "X", subjectKind: "p", objectKind: "p" }],
    });
    const b = plugin("b", {
      personaKinds: [{ id: "admin" }],
      predicates: [{ id: "X", subjectKind: "p", objectKind: "p" }],
    });
    const r = AccessControlRegistry.fromPlugins([a, b]);
    const dups = r.duplicates();
    expect(dups.map((d) => d.kind).sort()).toEqual([
      "personaKind",
      "predicate",
    ]);
  });
});

describe("AccessControlRegistry — projections", () => {
  it("compiles projection metadata from each contributor", () => {
    const a = plugin("a", {
      nodeKinds: [{ id: "p" }],
      predicates: [{ id: "X", subjectKind: "p", objectKind: "p" }],
      edgeProjections: [
        { predicate: "X", from: "t", subject: "s", object: "o" },
      ],
    });
    const r = AccessControlRegistry.fromPlugins([a]);
    const projs = r.projections();
    expect(projs).toHaveLength(1);
    expect(projs[0]).toMatchObject({
      predicate: "X",
      tableSqlName: "t",
      subjectColumn: "s",
      objectColumn: "o",
      contributedBy: "a",
    });
    expect(projs[0]?.validityStartColumn).toBeUndefined();
    expect(projs[0]?.validityEndColumn).toBeUndefined();
  });

  it("preserves temporal-validity column hints", () => {
    const a = plugin("a", {
      nodeKinds: [{ id: "p" }],
      predicates: [
        { id: "X", subjectKind: "p", objectKind: "p", temporal: true },
      ],
      edgeProjections: [
        {
          predicate: "X",
          from: "t",
          subject: "s",
          object: "o",
          validityStart: "start_at",
          validityEnd: "end_at",
        },
      ],
    });
    const r = AccessControlRegistry.fromPlugins([a]);
    const proj = r.projections()[0]!;
    expect(proj.validityStartColumn).toBe("start_at");
    expect(proj.validityEndColumn).toBe("end_at");
  });
});
