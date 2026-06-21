import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import { audienceResolversExtensionPoint } from "@plugin/plugin-audiences/extensionPoints";
import audiencesPlugin from "@plugin/plugin-audiences";
import rightsGraphModule, {
  makeRightsGraphResolvers,
} from "./index.js";

describe("makeRightsGraphResolvers (pure)", () => {
  it("resolveAllStudents returns distinct student object ids from active edges", () => {
    const r = makeRightsGraphResolvers(() => [
      {
        predicate: "CASE_MANAGES",
        subjectId: "cm1",
        objectId: "stu1",
        objectKind: "student",
      },
      {
        predicate: "TEACHES",
        subjectId: "t1",
        objectId: "stu1", // duplicate
        objectKind: "student",
      },
      {
        predicate: "TEACHES",
        subjectId: "t1",
        objectId: "stu2",
        objectKind: "student",
      },
      // non-student edge → excluded
      {
        predicate: "INVITED_TO",
        subjectId: "p1",
        objectId: "mtg1",
        objectKind: "meeting",
      },
    ]);
    expect([...r.resolveAllStudents()].sort()).toEqual(["stu1", "stu2"]);
  });

  it("resolveAllStudents drops expired edges", () => {
    const r = makeRightsGraphResolvers(() => [
      {
        predicate: "TEACHES",
        subjectId: "t1",
        objectId: "stu1",
        objectKind: "student",
        endAt: "2000-01-01",
      },
    ]);
    expect(r.resolveAllStudents()).toEqual([]);
  });

  it("resolveByGrade / resolveByIepStatus return empty (deferred to Tranche 5)", () => {
    const r = makeRightsGraphResolvers(() => []);
    expect(r.resolveByGrade("5")).toEqual([]);
    expect(r.resolveByIepStatus("active")).toEqual([]);
  });
});

describe("module-audiences-rights-graph — wired", () => {
  it("contributes 3 resolvers to the audienceResolversExtensionPoint", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin, rightsGraphModule],
      layers: [["base", { audiences: [] }]],
    });
    const resolvers = host.extensionPointRegistry.consume(
      audienceResolversExtensionPoint,
    );
    expect(resolvers.map((r) => r.kind).sort()).toEqual([
      "all_students",
      "by_grade",
      "by_iep_status",
    ]);
  });

  it("each resolver is callable + returns []", async () => {
    const { host } = await createTestHost({
      plugins: [audiencesPlugin, rightsGraphModule],
      layers: [["base", { audiences: [] }]],
    });
    const resolvers = host.extensionPointRegistry.consume(
      audienceResolversExtensionPoint,
    );
    for (const r of resolvers) {
      const result = r.resolve(undefined);
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([]);
    }
  });
});
