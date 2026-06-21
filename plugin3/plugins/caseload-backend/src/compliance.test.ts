/**
 * P7c/P7d over a real boot: recording a birthdate arms the two AGE-DRIVEN
 * statutory clocks (transition-before-14; §300.320(c) rights-transfer notice at
 * 17), already-passed milestones never arm, and the COMPLIANCE ROLLUP reads
 * pending clocks across exactly the matters the caller can see, due-soonest
 * first — straight from deadlines-as-data.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { coreServices, createBackendPlugin, type DeadlinesService } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { documentServiceFactory } from "@keystone/plugin-document-backend";
import { matterServiceFactory, matterServiceRef, type MatterService } from "@keystone/plugin-matter-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { AOM_CLOCK, TRANSITION_CLOCK } from "@keystone/plugin-caseload-common";
import { caseloadBackendPlugin, type CaseloadRouter } from "./index.js";

const casey = { id: "casey", kind: "case_manager" };
const morgan = { id: "morgan", kind: "case_manager" }; // a DIFFERENT caseload
const pat = { id: "pat", kind: "family" };

/** A DOB that makes the student `years` old today (ISO date only). */
const dobYearsAgo = (years: number): string => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d.toISOString().slice(0, 10);
};

describe("age milestones + the compliance rollup", () => {
  let t: TestBackend;
  let deadlines: DeadlinesService;

  beforeAll(async () => {
    let dir: DirectoryService | undefined;
    let matters: MatterService | undefined;
    let dl: DeadlinesService | undefined;
    const seed = createBackendPlugin({
      pluginId: "seed",
      register(reg) {
        reg.registerInit({
          deps: { directory: directoryServiceRef, matters: matterServiceRef, deadlines: coreServices.deadlines },
          init: ({ directory, matters: m, deadlines: d }) => {
            dir = directory;
            matters = m;
            dl = d;
          },
        });
      },
    });
    t = await bootTestBackend({
      features: [workflowServiceFactory, documentServiceFactory, directoryServiceFactory, matterServiceFactory, caseloadBackendPlugin, seed],
    });
    deadlines = dl!;
    matters!.createMatter({ id: "m-young", type: "iep", title: "Quinn Rivera" });
    matters!.createMatter({ id: "m-adult", type: "iep", title: "Theo Nguyen" });
    matters!.createMatter({ id: "m-other", type: "iep", title: "Dana Lee" });
    dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-young" });
    dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-adult" });
    dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "morgan", object: "m-other" });
    dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: "m-young" });
  });

  afterAll(async () => {
    await t.stop();
  });

  it("recording a 10-year-old's DOB arms BOTH age clocks, future-due, family-visible", async () => {
    const cm = t.client<CaseloadRouter>("caseload", casey);
    await cm.updateStudent.mutate({ matterId: "m-young", dateOfBirth: dobYearsAgo(10) });
    const rows = deadlines.listForTargets(["m-young"]);
    const transition = rows.find((d) => d.clockId === TRANSITION_CLOCK);
    const aom = rows.find((d) => d.clockId === AOM_CLOCK);
    expect(transition).toMatchObject({ channel: "milestones", satisfiedAt: null, firedAt: null });
    expect(transition?.notice).toMatchObject({ visibility: "family", title: "Transition planning is due before age 14" });
    expect(aom?.notice.title).toBe("Rights transfer at 18 — notice due");
    // 13th and 17th birthdays — both in the future for a 10-year-old.
    const now = new Date().toISOString();
    expect(transition!.dueAt > now).toBe(true);
    expect(aom!.dueAt > transition!.dueAt).toBe(true);
  });

  it("an 18-year-old's DOB arms NOTHING (both milestones are behind them)", async () => {
    const cm = t.client<CaseloadRouter>("caseload", casey);
    await cm.updateStudent.mutate({ matterId: "m-adult", dateOfBirth: dobYearsAgo(18) });
    expect(deadlines.listForTargets(["m-adult"])).toHaveLength(0);
  });

  it("the rollup shows MY caseload's pending clocks, due-soonest first — and never another caseload's", async () => {
    const mine = await t.client<CaseloadRouter>("caseload", casey).complianceDeadlines.query();
    expect(mine.map((r) => r.clockId)).toEqual([TRANSITION_CLOCK, AOM_CLOCK]);
    expect(mine[0]).toMatchObject({ matterId: "m-young", studentName: "Quinn Rivera", overdue: false });
    // morgan's caseload has no clocks; casey's never bleed over.
    expect(await t.client<CaseloadRouter>("caseload", morgan).complianceDeadlines.query()).toEqual([]);
  });

  it("a FAMILY viewer sees only their matter's family-visible clocks", async () => {
    const fam = await t.client<CaseloadRouter>("caseload", pat).complianceDeadlines.query();
    expect(fam.map((r) => [r.matterId, r.clockId])).toEqual([
      ["m-young", TRANSITION_CLOCK],
      ["m-young", AOM_CLOCK],
    ]);
  });
});
