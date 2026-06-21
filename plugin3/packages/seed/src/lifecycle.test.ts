/**
 * The lifecycle spine: each `stage:*` scenario parks the canonical student (Quinn
 * Rivera, m-quinn) at exactly one real machine state, and every stage is a true
 * PREFIX of the next (cumulative). A lightweight in-memory harness (real service
 * factories over `:memory:`) — no boot, no HTTP.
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
import { FlowStore } from "@keystone/state-machine";
import { ardFlowMachine } from "@keystone/plugin-iep-meeting-backend";
import { IEP_LIFECYCLE, seedToStage, type SeedDeps } from "./index.js";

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

const wfState = (d: SeedDeps, id: string): string | undefined => d.workflows.getWorkflow(id)?.state;

describe("IEP lifecycle stages", () => {
  it("referral lays the foundation only — matter + team edges, no workflows", () => {
    seedToStage(deps, "referral");
    expect(deps.matter.getMatter("m-quinn")?.title).toBe("Quinn Rivera");
    const edges = deps.directory.edgesForObject("m-quinn").map((e) => e.predicate).sort();
    expect(edges).toEqual([DirectoryPredicate.CASE_MANAGES, DirectoryPredicate.GUARDIAN_OF].sort());
    expect(deps.workflows.listWorkflowsForMatter("m-quinn")).toHaveLength(0);
  });

  it("consent_pending parks the consent flow at `requested`; nothing downstream exists", () => {
    seedToStage(deps, "consent_pending");
    expect(wfState(deps, "consent-m-quinn")).toBe("requested");
    expect(deps.workflows.getWorkflow("eval-m-quinn")).toBeUndefined();
  });

  it("eligible is a true prefix — consent ADVANCED to granted, eval handed off, eligibility decided", () => {
    seedToStage(deps, "eligible");
    expect(wfState(deps, "consent-m-quinn")).toBe("granted"); // advanced, not a 2nd row
    expect(deps.workflows.listWorkflowsForMatter("m-quinn").filter((w) => w.type === "consent")).toHaveLength(1);
    expect(wfState(deps, "eval-m-quinn")).toBe("eligibility_handoff");
    expect(wfState(deps, "elig-m-quinn")).toBe("eligible");
    expect(deps.documents.getDocument("iep-m-quinn")).toBeUndefined(); // drafting hasn't started
  });

  it("ard_signatures: the SHARED (pending_signatures) IEP with the parent signed and two slots pending", () => {
    seedToStage(deps, "ard_signatures");
    expect(wfState(deps, "ard-m-quinn")).toBe("adjourned_recording");
    // Adjournment shared the document — the family can read what they must sign.
    expect(deps.documents.getDocument("iep-m-quinn")?.state).toBe("pending_signatures");
    const sigs = deps.documents.listSignaturesForDocument("iep-m-quinn");
    expect(sigs.find((s) => s.role === "parent")?.signedAt).not.toBeNull();
    expect(sigs.filter((s) => s.signedAt === null).map((s) => s.role).sort()).toEqual(["case_manager", "lea_representative"]);
  });

  it("active: ARD active, the document in force, all three signed", () => {
    seedToStage(deps, "active");
    expect(wfState(deps, "ard-m-quinn")).toBe("active");
    expect(deps.documents.getDocument("iep-m-quinn")?.state).toBe("active");
    // The activation arms the annual-review clock (the reviewDue cell's source).
    expect(deps.deadlines.listForTargets(["ard-m-quinn"]).filter((d) => d.clockId === "annual_review" && d.satisfiedAt === null)).toHaveLength(1);
    expect(deps.documents.listSignaturesForDocument("iep-m-quinn").every((s) => s.signedAt !== null)).toBe(true);
  });

  it("amendment opens on the in-force IEP (the active document survives)", () => {
    seedToStage(deps, "amendment");
    expect(wfState(deps, "amend-m-quinn")).toBe("under_review");
    expect(deps.documents.getDocument("iep-m-quinn")?.state).toBe("active");
  });

  it("PARK regression: a seeded workflow's MACHINE agrees with its row — live events advance, not replay from initial", () => {
    seedToStage(deps, "ard_signatures");
    const fs = new FlowStore(deps.db);
    // Before FlowStore.park, the snapshot store was empty here: state() read
    // "proposed" and the completion event silently no-oped (changed: false) —
    // a seeded signing window could never complete live.
    expect(fs.state(ardFlowMachine, "ard-m-quinn")).toBe("adjourned_recording");
    expect(fs.send(ardFlowMachine, "ard-m-quinn", { type: "signatures_complete" })).toMatchObject({ state: "active", changed: true });
  });

  it("amendment_routed: a second ARD cycle opens and the redline marks every cycle-1 signature STALE", () => {
    seedToStage(deps, "amendment_routed");
    expect(wfState(deps, "amend-m-quinn")).toBe("routed_to_meeting");
    expect(deps.workflows.getWorkflow("amend-m-quinn")?.metadata["routedToArdWorkflowId"]).toBe("ard2-m-quinn");
    expect(wfState(deps, "ard2-m-quinn")).toBe("in_meeting");
    expect(wfState(deps, "ard-m-quinn")).toBe("active"); // stay-put: cycle 1 still in force
    // The amendment version outranks every signed version → all stale, none mutated.
    const sigs = deps.documents.listSignaturesForDocument("iep-m-quinn");
    expect(sigs).toHaveLength(3);
    expect(sigs.every((s) => s.signedAt !== null && s.stale)).toBe(true);
  });

  it("amendment_signing: the re-sign window — ARD2 adjourned, the doc re-shared, its OWN response clock armed", () => {
    seedToStage(deps, "amendment_signing");
    expect(wfState(deps, "ard2-m-quinn")).toBe("adjourned_recording");
    expect(deps.documents.getDocument("iep-m-quinn")?.state).toBe("pending_signatures");
    expect(deps.deadlines.listForTargets(["ard2-m-quinn"]).filter((d) => d.clockId === "parent_response" && d.satisfiedAt === null)).toHaveLength(1);
    // Cycle 1's response clock stays satisfied (its window closed long ago).
    expect(deps.deadlines.listForTargets(["ard-m-quinn"]).find((d) => d.clockId === "parent_response")?.satisfiedAt).not.toBeNull();
  });

  it("re-seeding the STALENESS stage never heals it — seedSignature is idempotent on the act", () => {
    // A dev restart re-runs the prefix over live data. signDocument allows
    // re-signing a stale slot, so a naive re-run would append healing acts bound
    // to the amendment head — silently un-staling the fixture whose point IS the
    // staleness. (Caught live by the first amendment_signing boot.)
    seedToStage(deps, "amendment_signing");
    seedToStage(deps, "amendment_signing");
    const sigs = deps.documents.listSignaturesForDocument("iep-m-quinn");
    expect(sigs.every((s) => s.signedAt !== null && s.stale)).toBe(true);
    expect(deps.documents.listSignatureActsForDocument("iep-m-quinn")).toHaveLength(3); // one act per signer, ever
  });

  it("re-seeding a stage is idempotent — no duplicate workflows or runaway signatures", () => {
    seedToStage(deps, "active");
    seedToStage(deps, "active");
    // consent, eval, elig, ard — one row each, advanced in place (not duplicated).
    expect(deps.workflows.listWorkflowsForMatter("m-quinn")).toHaveLength(4);
    expect(deps.workflows.listWorkflowsForMatter("m-quinn").map((w) => w.type).sort()).toEqual(["ard", "consent", "eligibility", "evaluation"]);
    expect(deps.documents.listSignaturesForDocument("iep-m-quinn")).toHaveLength(3);
  });

  it("unknown stage throws", () => {
    expect(() => seedToStage(deps, "nope")).toThrow(/unknown lifecycle stage/);
  });

  it("the registry exposes one scenario per step, named stage:<key>", () => {
    expect(IEP_LIFECYCLE.map((s) => s.key)).toContain("ard_signatures");
    expect(IEP_LIFECYCLE.every((s) => s.stage.length > 0 && s.surfaces.length > 0)).toBe(true);
  });
});
