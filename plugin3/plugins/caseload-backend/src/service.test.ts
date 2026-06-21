/**
 * assembleCaseload — unit coverage of the aggregator core in isolation (fake
 * matter/directory/accessControl). Proves the SPINE (admin sees all; others see
 * only edge-reachable matters), the FAIL-CLOSED access filter (a denied matter is
 * dropped even if it was a candidate), the ENRICH merge (contributor cells land
 * under the contributor key; an un-enriched row stays empty), and stable name
 * sort. The real policy + edges + HTTP are covered in index.boot.test.ts.
 */
import { describe, it, expect } from "vitest";
import type { AccessControlService, Edge } from "@keystone/backend-plugin-api";
import type { MatterService } from "@keystone/plugin-matter-backend";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import type { Matter } from "@keystone/plugin-matter-common";
import type { CaseloadCell, CaseloadContributor } from "@keystone/plugin-caseload-common";
import { assembleCaseload } from "./service.js";

const matter = (id: string, title: string): Matter => ({
  id,
  type: "iep",
  title,
  identifiers: {},
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const ALL: readonly Matter[] = [matter("m2", "Riley Kim"), matter("m1", "Sam Carter"), matter("m3", "Avery Lee")];

function fakeMatter(list: readonly Matter[] = ALL): MatterService {
  const byId = new Map(list.map((m) => [m.id, m]));
  return {
    listMatters: () => list,
    getMatter: (id: string) => byId.get(id),
    getMatters: (ids: readonly string[]) => ids.map((id) => byId.get(id)).filter((m): m is Matter => m !== undefined),
  } as unknown as MatterService;
}

function fakeDirectory(edgesBySubject: Record<string, readonly Edge[]>): DirectoryService {
  return {
    edgesForSubject: (subjectId: string) => edgesBySubject[subjectId] ?? [],
  } as unknown as DirectoryService;
}

/** Allow only the matter ids in `allow`; everything else denied (models fail-closed). */
function fakeAccessControl(allow: ReadonlySet<string>): AccessControlService {
  return {
    canPerform: (_policy: unknown, target: Record<string, unknown>) => ({ allowed: allow.has(String(target["matterId"])) }),
  } as unknown as AccessControlService;
}

const edge = (subject: string, object: string): Edge => ({ predicate: "directory.CASE_MANAGES", subject, object });

describe("assembleCaseload — spine", () => {
  it("administrator sees every matter (no edge needed), sorted by name", () => {
    const rows = assembleCaseload(
      { matter: fakeMatter(), directory: fakeDirectory({}), accessControl: fakeAccessControl(new Set(["m1", "m2", "m3"])), contributors: [] },
      { id: "avery", kind: "administrator" },
    );
    expect(rows.map((r) => r.studentName)).toEqual(["Avery Lee", "Riley Kim", "Sam Carter"]);
  });

  it("auditor also sees every matter", () => {
    const rows = assembleCaseload(
      { matter: fakeMatter(), directory: fakeDirectory({}), accessControl: fakeAccessControl(new Set(["m1", "m2", "m3"])), contributors: [] },
      { id: "ada", kind: "auditor" },
    );
    expect(rows).toHaveLength(3);
  });

  it("a case_manager sees ONLY matters reachable by an edge", () => {
    const rows = assembleCaseload(
      {
        matter: fakeMatter(),
        directory: fakeDirectory({ casey: [edge("casey", "m1"), edge("casey", "m3")] }),
        accessControl: fakeAccessControl(new Set(["m1", "m3"])),
        contributors: [],
      },
      { id: "casey", kind: "case_manager" },
    );
    expect(rows.map((r) => r.matterId).sort()).toEqual(["m1", "m3"]);
  });

  it("is fail-closed: a candidate the policy denies is dropped", () => {
    // casey has edges to m1 + m3, but the policy only allows m1 (e.g. m3's edge
    // was revoked between the walk and the gate). m3 must NOT appear.
    const rows = assembleCaseload(
      {
        matter: fakeMatter(),
        directory: fakeDirectory({ casey: [edge("casey", "m1"), edge("casey", "m3")] }),
        accessControl: fakeAccessControl(new Set(["m1"])),
        contributors: [],
      },
      { id: "casey", kind: "case_manager" },
    );
    expect(rows.map((r) => r.matterId)).toEqual(["m1"]);
  });

  it("a non-admin with no edges sees an empty caseload", () => {
    const rows = assembleCaseload(
      { matter: fakeMatter(), directory: fakeDirectory({}), accessControl: fakeAccessControl(new Set(["m1", "m2", "m3"])), contributors: [] },
      { id: "stranger", kind: "case_manager" },
    );
    expect(rows).toEqual([]);
  });

  it("breaks a same-name tie by id (stable order for two identically-named students)", () => {
    const dupes = [matter("m-b", "Sam Carter"), matter("m-a", "Sam Carter")];
    const rows = assembleCaseload(
      { matter: fakeMatter(dupes), directory: fakeDirectory({}), accessControl: fakeAccessControl(new Set(["m-a", "m-b"])), contributors: [] },
      { id: "avery", kind: "administrator" },
    );
    // Same title → id ascending, regardless of input order.
    expect(rows.map((r) => r.matterId)).toEqual(["m-a", "m-b"]);
  });

  it("administrator bypass is candidate-selection only — the policy STILL gates (fail-closed for admin too)", () => {
    // admin sees all matters as candidates, but the policy denies m2 → it must drop.
    const rows = assembleCaseload(
      { matter: fakeMatter(), directory: fakeDirectory({}), accessControl: fakeAccessControl(new Set(["m1", "m3"])), contributors: [] },
      { id: "avery", kind: "administrator" },
    );
    expect(rows.map((r) => r.matterId).sort()).toEqual(["m1", "m3"]); // m2 denied even for admin
  });
});

describe("assembleCaseload — enrich", () => {
  const allDeps = (contributors: readonly CaseloadContributor[]) => ({
    matter: fakeMatter(),
    directory: fakeDirectory({}),
    accessControl: fakeAccessControl(new Set(["m1", "m2", "m3"])),
    contributors,
  });
  const cell = (label: string): CaseloadCell => ({ kind: "iepStatus", label, tone: "info" });

  it("attaches each contributor's cell under its key", () => {
    const c: CaseloadContributor = {
      key: "iepStatus",
      enrich: ({ matterIds }) => new Map(matterIds.map((id) => [id, cell(id)])),
    };
    const rows = assembleCaseload(allDeps([c]), { id: "avery", kind: "administrator" });
    expect(rows.every((r) => r.cells["iepStatus"]?.label === r.matterId)).toBe(true);
  });

  it("leaves a row's cell absent when a contributor omits that matter", () => {
    const c: CaseloadContributor = {
      key: "iepStatus",
      enrich: () => new Map([["m1", cell("only-m1")]]),
    };
    const rows = assembleCaseload(allDeps([c]), { id: "avery", kind: "administrator" });
    const m1 = rows.find((r) => r.matterId === "m1");
    const m2 = rows.find((r) => r.matterId === "m2");
    expect(m1?.cells["iepStatus"]?.label).toBe("only-m1");
    expect(m2?.cells["iepStatus"]).toBeUndefined();
  });

  it("isolates a throwing contributor: the spine + healthy cells survive, error is reported", () => {
    const errors: string[] = [];
    const boom: CaseloadContributor = {
      key: "boom",
      enrich: () => {
        throw new Error("contributor blew up");
      },
    };
    const ok: CaseloadContributor = {
      key: "iepStatus",
      enrich: ({ matterIds }) => new Map(matterIds.map((id) => [id, cell("fine")])),
    };
    const rows = assembleCaseload(
      { ...allDeps([boom, ok]), onContributorError: (key) => errors.push(key) },
      { id: "avery", kind: "administrator" },
    );
    // The list did NOT 500 — every row is present with the healthy cell; the bad one is just absent.
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.cells["iepStatus"]?.label === "fine")).toBe(true);
    expect(rows.every((r) => r.cells["boom"] === undefined)).toBe(true);
    expect(errors).toEqual(["boom"]);
  });

  it("a contributor only sees ALLOWED matterIds (never denied ones)", () => {
    const seen: string[] = [];
    const c: CaseloadContributor = {
      key: "spy",
      enrich: ({ matterIds }) => {
        seen.push(...matterIds);
        return new Map();
      },
    };
    assembleCaseload(
      {
        matter: fakeMatter(),
        directory: fakeDirectory({ casey: [edge("casey", "m1"), edge("casey", "m2")] }),
        accessControl: fakeAccessControl(new Set(["m1"])), // m2 denied
        contributors: [c],
      },
      { id: "casey", kind: "case_manager" },
    );
    expect(seen).toEqual(["m1"]); // the denied m2 never reaches the contributor
  });
});
