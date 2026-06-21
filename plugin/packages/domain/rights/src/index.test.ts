import { describe, expect, it } from "vitest";
import {
  activeEdges,
  allow,
  deny,
  requireEdge,
  requireRole,
  viewerHasAnyEdgeTo,
  viewerHasEdgeTo,
  visibleObjectIds,
  type GraphEdge,
  type Viewer,
} from "./index.js";

// Iter 1 (IEP product loop) renames: teacher → special_ed_teacher
// (the test predicate `TEACHES + CASE_MANAGES` matches sped teacher
// per PREDICATES_FOR_PERSONA), parent → family, specialist →
// related_service_provider.
const teacher: Viewer = { personId: "t1", kind: "special_ed_teacher" };
const parent: Viewer = { personId: "p1", kind: "family" };
const cm: Viewer = { personId: "cm1", kind: "case_manager" };
const admin: Viewer = { personId: "a1", kind: "administrator" };
const auditor: Viewer = { personId: "au1", kind: "auditor" };
const specialist: Viewer = { personId: "s1", kind: "related_service_provider" };

function edge(
  subjectId: string,
  predicate: GraphEdge["predicate"],
  objectId: string,
  extra: Partial<GraphEdge> = {},
): GraphEdge {
  return { subjectId, predicate, objectId, ...extra };
}

describe("allow / deny", () => {
  it("allow returns ok:true", () => {
    expect(allow()).toEqual({ ok: true });
  });
  it("deny returns ok:false with the reason", () => {
    expect(deny("nope")).toEqual({ ok: false, reason: "nope" });
  });
});

describe("activeEdges", () => {
  it("keeps edges without a date window", () => {
    const e = edge("t1", "TEACHES", "stu1");
    expect(activeEdges([e])).toEqual([e]);
  });

  it("drops edges whose startAt is after asOf", () => {
    const future = edge("t1", "TEACHES", "stu1", {
      startAt: "2099-01-01T00:00:00Z",
    });
    expect(activeEdges([future])).toEqual([]);
  });

  it("drops edges whose endAt is before asOf", () => {
    const past = edge("t1", "TEACHES", "stu1", {
      endAt: "2000-01-01T00:00:00Z",
    });
    expect(activeEdges([past])).toEqual([]);
  });

  it("respects an explicit asOf parameter", () => {
    const e = edge("t1", "TEACHES", "stu1", {
      startAt: "2020-01-01",
      endAt: "2021-01-01",
    });
    expect(activeEdges([e], new Date("2020-06-01"))).toEqual([e]);
    expect(activeEdges([e], new Date("2022-01-01"))).toEqual([]);
  });
});

describe("viewerHasEdgeTo", () => {
  it("true when the (viewer, predicate, object) triple matches", () => {
    expect(
      viewerHasEdgeTo(teacher, "TEACHES", "stu1", [
        edge("t1", "TEACHES", "stu1"),
      ]),
    ).toBe(true);
  });

  it("false when the predicate doesn't match", () => {
    expect(
      viewerHasEdgeTo(teacher, "EVALUATED", "stu1", [
        edge("t1", "TEACHES", "stu1"),
      ]),
    ).toBe(false);
  });

  it("false when the subject doesn't match", () => {
    expect(
      viewerHasEdgeTo(teacher, "TEACHES", "stu1", [
        edge("other", "TEACHES", "stu1"),
      ]),
    ).toBe(false);
  });

  it("respects active-window filtering", () => {
    expect(
      viewerHasEdgeTo(teacher, "TEACHES", "stu1", [
        edge("t1", "TEACHES", "stu1", { endAt: "2000-01-01" }),
      ]),
    ).toBe(false);
  });
});

describe("viewerHasAnyEdgeTo", () => {
  it("true when any edge connects viewer to object", () => {
    expect(
      viewerHasAnyEdgeTo(teacher, "stu1", [
        edge("t1", "TEACHES", "stu1"),
      ]),
    ).toBe(true);
  });
  it("false when no edge connects viewer to object", () => {
    expect(
      viewerHasAnyEdgeTo(teacher, "stu1", [
        edge("t1", "TEACHES", "other"),
      ]),
    ).toBe(false);
  });
});

describe("visibleObjectIds", () => {
  it('returns "all" for administrators', () => {
    expect(visibleObjectIds(admin, [])).toBe("all");
  });
  it('returns "all" for auditors', () => {
    expect(visibleObjectIds(auditor, [])).toBe("all");
  });
  it("returns the set of objects via allowed predicates", () => {
    const edges = [
      edge("t1", "TEACHES", "stu1"),
      edge("t1", "CASE_MANAGES", "stu2"),
      edge("t1", "EVALUATED", "stu3"), // teacher persona doesn't have EVALUATED
    ];
    const result = visibleObjectIds(teacher, edges) as Set<string>;
    expect([...result].sort()).toEqual(["stu1", "stu2"]);
  });
  it("returns an empty set for a null viewer", () => {
    const result = visibleObjectIds(null, []) as Set<string>;
    expect([...result]).toEqual([]);
  });
  it("filters by objectKind when supplied", () => {
    const edges = [
      edge("p1", "GUARDIAN_OF", "stu1", { objectKind: "student" }),
      edge("p1", "GUARDIAN_OF", "mtg1", { objectKind: "meeting" }),
    ];
    const result = visibleObjectIds(parent, edges, {
      objectKind: "student",
    }) as Set<string>;
    expect([...result]).toEqual(["stu1"]);
  });
  it("specialist sees EVALUATED + RESPONSIBLE_FOR edges", () => {
    const edges = [
      edge("s1", "EVALUATED", "stu1"),
      edge("s1", "RESPONSIBLE_FOR", "stu2"),
      edge("s1", "TEACHES", "stu3"), // not in specialist's allowlist
    ];
    const result = visibleObjectIds(specialist, edges) as Set<string>;
    expect([...result].sort()).toEqual(["stu1", "stu2"]);
  });
  it("case_manager sees CASE_MANAGES", () => {
    const edges = [edge("cm1", "CASE_MANAGES", "stu1")];
    const result = visibleObjectIds(cm, edges) as Set<string>;
    expect([...result]).toEqual(["stu1"]);
  });
  it("parent sees GUARDIAN_OF", () => {
    const edges = [
      edge("p1", "GUARDIAN_OF", "child1"),
      edge("p1", "GUARDIAN_OF", "child2"),
    ];
    const result = visibleObjectIds(parent, edges) as Set<string>;
    expect([...result].sort()).toEqual(["child1", "child2"]);
  });
});

describe("requireRole", () => {
  it("returns null when the viewer's role is allowed", () => {
    expect(
      requireRole(teacher, ["special_ed_teacher", "related_service_provider"]),
    ).toBeNull();
  });
  it("returns a deny when the viewer's role isn't allowed", () => {
    const result = requireRole(parent, ["special_ed_teacher"]);
    expect(result).toEqual({
      ok: false,
      reason: expect.stringContaining("family cannot perform"),
    });
  });
});

describe("requireEdge", () => {
  it("returns null when the (subject, predicate, object) edge exists", () => {
    const edges = [edge("t1", "TEACHES", "stu1")];
    expect(requireEdge(edges, "TEACHES", "t1", "stu1")).toBeNull();
  });
  it("returns a deny with a clear message when missing", () => {
    const result = requireEdge([], "TEACHES", "t1", "stu1");
    expect(result).toEqual({
      ok: false,
      reason: expect.stringContaining("missing relationship TEACHES"),
    });
  });
  it("treats expired edges as missing", () => {
    const edges = [
      edge("t1", "TEACHES", "stu1", { endAt: "2000-01-01" }),
    ];
    expect(requireEdge(edges, "TEACHES", "t1", "stu1")).not.toBeNull();
  });
});
