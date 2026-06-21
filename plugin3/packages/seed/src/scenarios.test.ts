/**
 * Every scenario must seed cleanly on a fresh db AND be idempotent on a re-run
 * (dev restart / a test that seeds twice) — no throws, no duplicate rows. Plus the
 * shape each scenario promises: demo's roster + per-persona edges; complex's
 * concurrent + off-path workflows. A lightweight in-memory harness (real service
 * factories over `:memory:`), no boot/HTTP.
 */
import { describe, it, expect, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { createMatterService, ensureMatterTables } from "@keystone/plugin-matter-backend";
import { createDirectoryService, ensureDirectoryTables } from "@keystone/plugin-directory-backend";
import { createWorkflowService, ensureWorkflowTables } from "@keystone/plugin-workflow-backend";
import { createDocumentService, ensureDocumentTables } from "@keystone/plugin-document-backend";
import { ensureMessageTables } from "@keystone/plugin-messages-core-backend";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import type { DeadlinesService, StoredDeadline } from "@keystone/backend-plugin-api";
import { SCENARIOS, runScenario, type SeedDeps } from "./index.js";

/** In-memory deadlines for seed units — arm/satisfy bookkeeping only. */
function fakeDeadlines(): DeadlinesService {
  const rows = new Map<string, StoredDeadline>();
  const key = (t: string, c: string) => `${t}:${c}`;
  return {
    arm: (spec) => {
      const k = key(spec.targetId, spec.clockId);
      const prior = rows.get(k);
      if (prior !== undefined && (prior.satisfiedAt !== null || prior.firedAt !== null)) return;
      rows.set(k, { ...spec, armedAt: "1970-01-01T00:00:00.000Z", satisfiedAt: null, firedAt: null });
    },
    satisfy: (t, c, at) => {
      const d = rows.get(key(t, c));
      if (d !== undefined && d.satisfiedAt === null && d.firedAt === null) rows.set(key(t, c), { ...d, satisfiedAt: at ?? "1970-01-01T00:00:00.000Z" });
    },
    listForTargets: (ids) => [...rows.values()].filter((d) => ids.includes(d.targetId)),
    listDue: (now) => [...rows.values()].filter((d) => d.dueAt <= now && d.satisfiedAt === null && d.firedAt === null),
    markFired: (t, c, at) => {
      const d = rows.get(key(t, c));
      if (d === undefined || d.satisfiedAt !== null || d.firedAt !== null) return false;
      rows.set(key(t, c), { ...d, firedAt: at });
      return true;
    },
  };
}

function freshDeps(): SeedDeps {
  const db = drizzle(new Database(":memory:"));
  ensureMatterTables(db);
  ensureDirectoryTables(db);
  ensureWorkflowTables(db);
  ensureDocumentTables(db);
  ensureMessageTables(db);
  return {
    matter: createMatterService(db),
    directory: createDirectoryService(db),
    workflows: createWorkflowService(db),
    documents: createDocumentService(db),
    deadlines: fakeDeadlines(),
    db,
  };
}

let deps: SeedDeps;
beforeEach(() => {
  deps = freshDeps();
});

describe("seed scenarios", () => {
  it("every registered scenario seeds without throwing and is idempotent", () => {
    for (const name of Object.keys(SCENARIOS)) {
      const d = freshDeps();
      SCENARIOS[name]!.seed(d);
      const after = d.matter.countMatters();
      expect(after).toBeGreaterThan(0);
      SCENARIOS[name]!.seed(d); // re-run
      expect(d.matter.countMatters()).toBe(after); // no duplicates
    }
  });

  it("runScenario falls back to demo for an unknown name", () => {
    expect(runScenario(deps, "does-not-exist").name).toBe("demo");
    expect(deps.matter.getMatter("m-sam")).toBeDefined();
  });

  it("demo: casey case-manages her four students, each with an IEP conversation", () => {
    SCENARIOS.demo!.seed(deps);
    const caseyMatters = deps.directory
      .edgesForSubject("casey")
      .filter((e) => e.predicate === DirectoryPredicate.CASE_MANAGES)
      .map((e) => e.object)
      .sort();
    expect(caseyMatters).toEqual(["m-ada", "m-jordan", "m-riley", "m-sam"]);
    // m-sam's IEP is active (fully signed); its thread root + two comments exist.
    expect(deps.documents.getDocument("iep-m-sam")?.state).toBe("active");
    expect(deps.documents.getDocument("iep-m-sam-m1")).toBeDefined();
    expect(deps.documents.listSignaturesForDocument("iep-m-sam").every((s) => s.signedAt !== null)).toBe(true);
    // Every ACTIVE ARD carries its §300.324(b) annual-review clock (the reviewDue
    // caseload cell reads the deadlines table — a missing arm blanks the column).
    for (const ardId of ["ard-m-sam", "ard-m-dana", "ard-m-eli"]) {
      const clocks = deps.deadlines.listForTargets([ardId]).filter((d) => d.clockId === "annual_review" && d.satisfiedAt === null);
      expect(clocks, `active ARD ${ardId} must arm its annual-review clock`).toHaveLength(1);
    }
  });

  it("complex: m-max has concurrent in-flight workflows + a signing-window IEP; m-zoe is off-path with no IEP", () => {
    SCENARIOS.complex!.seed(deps);
    const maxTypes = deps.workflows.listWorkflowsForMatter("m-max").map((w) => w.type).sort();
    expect(maxTypes).toEqual(["amendment", "ard", "ard", "consent", "eligibility", "evaluation"]);
    // signing window: parent signed, two pending → not all signed.
    const sigs = deps.documents.listSignaturesForDocument("iep-m-max");
    expect(sigs.some((s) => s.signedAt !== null)).toBe(true);
    expect(sigs.some((s) => s.signedAt === null)).toBe(true);
    // m-zoe: not eligible → no IEP on file.
    expect(deps.documents.getDocument("iep-m-zoe")).toBeUndefined();
    expect(deps.workflows.getWorkflow("elig-m-zoe")?.state).toBe("not_eligible");
  });

  it("veteran: m-theo has ~3 years of history — three annual ARDs (two superseded) + a triennial re-eval", () => {
    SCENARIOS.veteran!.seed(deps);
    const ards = deps.workflows.listWorkflowsForMatter("m-theo").filter((w) => w.type === "ard");
    expect(ards).toHaveLength(4); // y1, y2, y3 (superseded) + current (signing)
    expect(ards.filter((w) => w.state === "superseded")).toHaveLength(3);
    expect(deps.workflows.getWorkflow("ard-theo-cur")?.state).toBe("adjourned_recording");
    // initial eval lineage completed; the triennial re-eval is in flight.
    expect(deps.workflows.getWorkflow("eval-theo-init")?.state).toBe("eligibility_handoff");
    expect(deps.workflows.getWorkflow("eval-theo-re")?.state).toBe("testing");
    // The file room has documents of record beyond the IEP: PWN + meeting notices
    // (the formal artifacts sent to the family), all post-share.
    const docs = deps.documents.listDocumentsForMatter("m-theo");
    expect(docs.some((d) => d.type === "pwn")).toBe(true);
    expect(docs.filter((d) => d.type === "meeting_notice").length).toBeGreaterThanOrEqual(3);
    expect(deps.documents.getDocument("notice-theo-cur")?.state).toBe("sent");
    // Every record has a content history (≥ the creation version); the IEP shows a
    // multi-entry chain (Created + two edits) for the History view.
    const iepVersions = deps.documents.listVersionsForDocument("iep-m-theo");
    expect(iepVersions.map((v) => v.changeSummary)).toEqual(["Created", "Updated present levels (PLAAFP)", "Revised goals and service minutes"]);
    expect(deps.documents.listVersionsForDocument("pwn-theo-y1")).toHaveLength(1); // a record's creation version
    // The snapshots EVOLVE across versions, so the per-version diff (slice c) is a
    // real redline: v3's body adds goals + service minutes that v2 didn't carry.
    const body = (n: number) => (iepVersions[n]?.snapshot as { profile?: { body?: Record<string, unknown> } }).profile?.body ?? {};
    expect(body(0)).toEqual({}); // creation: empty body
    expect(body(1)["presentLevels"]).toContain("mid-Grade-3");
    expect(body(2)["goals"]).toBeDefined();
    expect(body(2)["services"]).toBeDefined();
    expect(body(1)["presentLevels"]).not.toEqual(body(2)["presentLevels"]); // plaafp changed v2→v3
  });

  it("veteran: re-seeding is idempotent on the version chain (no unbounded growth)", () => {
    SCENARIOS.veteran!.seed(deps);
    SCENARIOS.veteran!.seed(deps); // a dev restart re-runs the scenario
    expect(deps.documents.listVersionsForDocument("iep-m-theo")).toHaveLength(3); // not 6
    expect(deps.documents.listVersionsForDocument("pwn-theo-y1")).toHaveLength(1);
  });
});
