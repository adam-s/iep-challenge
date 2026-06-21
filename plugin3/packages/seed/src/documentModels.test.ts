/**
 * P6's verification clause: SCHEMA ROUND-TRIP ON EVERY SEED FIXTURE. Each
 * scenario (demo, complex, veteran, every stage:*) runs over a document service
 * with the three real document models REGISTERED — exactly the dev-boot
 * ordering (plugins register models at init; the seed startup hook runs after)
 * — so a fixture whose body drifts from the §300.320(a)/§300.503(b)/§300.322(b)
 * schemas fails AT THE WRITE, in this test, before it ever reaches a demo.
 * Then a belt-and-braces walk: every persisted document + version snapshot of
 * a modeled type re-validates.
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { createMatterService, ensureMatterTables } from "@keystone/plugin-matter-backend";
import { createDirectoryService, ensureDirectoryTables } from "@keystone/plugin-directory-backend";
import { createWorkflowService, ensureWorkflowTables } from "@keystone/plugin-workflow-backend";
import { createDocumentService, ensureDocumentTables } from "@keystone/plugin-document-backend";
import { ensureMessageTables } from "@keystone/plugin-messages-core-backend";
import type { DeadlinesService, StoredDeadline } from "@keystone/backend-plugin-api";
import type { DocumentModel } from "@keystone/plugin-document-common";
import { IEP_DOC_TYPE, IepProfile } from "@keystone/plugin-iep-common";
import { PWN_DOC_TYPE, PwnProfile } from "@keystone/plugin-pwn-common";
import { MEETING_NOTICE_DOC_TYPE, MeetingNoticeProfile } from "@keystone/plugin-meeting-notice-common";
import { PROGRESS_DOC_TYPE, ProgressProfile } from "@keystone/plugin-progress-common";
import { SCENARIOS, type SeedDeps } from "./index.js";

/** Every registered model, exactly as the backend plugins register them. */
const MODELS: readonly DocumentModel[] = [
  { id: IEP_DOC_TYPE, label: "Individualized Education Program", classification: "A_legal", profileSchema: IepProfile },
  { id: PWN_DOC_TYPE, label: "Prior Written Notice", classification: "A_legal", profileSchema: PwnProfile },
  { id: MEETING_NOTICE_DOC_TYPE, label: "Meeting Notice", classification: "A_legal", profileSchema: MeetingNoticeProfile },
  { id: PROGRESS_DOC_TYPE, label: "Progress Report", classification: "B_communication", profileSchema: ProgressProfile },
];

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

/** Fresh in-memory deps with the models registered BEFORE any seed write (the boot ordering). */
function modeledDeps(): SeedDeps {
  const db = drizzle(new Database(":memory:"));
  ensureMatterTables(db);
  ensureDirectoryTables(db);
  ensureWorkflowTables(db);
  ensureDocumentTables(db);
  ensureMessageTables(db);
  const documents = createDocumentService(db);
  for (const m of MODELS) documents.registerModel(m);
  return {
    matter: createMatterService(db),
    directory: createDirectoryService(db),
    workflows: createWorkflowService(db),
    documents,
    deadlines: fakeDeadlines(),
    db,
  };
}

describe("document models — every seed fixture round-trips through the registered schemas", () => {
  const modeled = new Set<string>(MODELS.map((m) => m.id));

  /** Seed under validation, then re-validate everything persisted; returns how many rows were checked. */
  function roundTrip(scenarioName: string): number {
    const deps = modeledDeps();
    // The write-path half: any out-of-schema fixture THROWS right here.
    SCENARIOS[scenarioName]!.seed(deps);
    // The walk-back half: everything persisted re-validates (docs + snapshots).
    let checked = 0;
    for (const doc of deps.documents.listAllDocuments()) {
      if (!modeled.has(doc.type)) continue;
      const model = deps.documents.getModel(doc.type)!;
      expect(model.profileSchema.safeParse(doc.profile).success).toBe(true);
      for (const v of deps.documents.listVersionsForDocument(doc.id)) {
        const profile = (v.snapshot as Record<string, unknown>)["profile"];
        expect(model.profileSchema.safeParse(profile).success).toBe(true);
        checked++;
      }
      checked++;
    }
    return checked;
  }

  for (const name of Object.keys(SCENARIOS)) {
    it(`scenario "${name}" seeds cleanly under validation, and every stored row re-validates`, () => {
      roundTrip(name); // pre-IEP stages legitimately carry zero modeled docs
    });
  }

  it("the document-bearing scenarios actually exercise the models (the walk isn't vacuous)", () => {
    for (const name of ["demo", "complex", "veteran", "stage:amendment_signing"]) {
      expect(roundTrip(name)).toBeGreaterThan(0);
    }
  });

  it("a write that violates a model THROWS (the blob door is closed)", () => {
    const deps = modeledDeps();
    deps.matter.createMatter({ id: "m-x", type: "iep", title: "X" });
    expect(() =>
      deps.documents.createDocument({
        id: "iep-bad",
        matterId: "m-x",
        type: IEP_DOC_TYPE,
        title: "Bad",
        state: "draft",
        source: "composer",
        authorPartyId: "casey",
        profile: { body: { freeformLegacyKey: "nope" } },
        previewLine: "",
      }),
    ).toThrow(/failed its registered document model/);
    // …and an UNMODELED type still writes freely (prototyping mode preserved).
    expect(() =>
      deps.documents.createDocument({
        id: "scratch-1",
        matterId: "m-x",
        type: "scratchpad",
        title: "Anything",
        state: "draft",
        source: "composer",
        authorPartyId: "casey",
        profile: { whatever: { nested: true } },
        previewLine: "",
      }),
    ).not.toThrow();
  });

  it("updateDocumentProfile and addVersion reject out-of-schema bodies (every write path is guarded)", () => {
    const deps = modeledDeps();
    deps.matter.createMatter({ id: "m-x", type: "iep", title: "X" });
    deps.documents.createDocument({
      id: "iep-ok",
      matterId: "m-x",
      type: IEP_DOC_TYPE,
      title: "OK",
      state: "draft",
      source: "composer",
      authorPartyId: "casey",
      profile: { body: {} },
      previewLine: "",
    });
    expect(() => deps.documents.updateDocumentProfile("iep-ok", { body: { plaafp: "legacy key" } })).toThrow(
      /failed its registered document model/,
    );
    expect(() =>
      deps.documents.addVersion({ documentId: "iep-ok", snapshot: { title: "OK", profile: { body: { goals: 42 } } }, createdByPartyId: "casey" }),
    ).toThrow(/failed its registered document model/);
    // A modeled snapshot WITHOUT its profile is a malformed record (the body is the artifact).
    expect(() =>
      deps.documents.addVersion({ documentId: "iep-ok", snapshot: { title: "OK" }, createdByPartyId: "casey" }),
    ).toThrow(/must carry its profile/);
    // A version can never be orphaned — modeled or not.
    expect(() =>
      deps.documents.addVersion({ documentId: "ghost", snapshot: { title: "?", profile: {} }, createdByPartyId: "casey" }),
    ).toThrow(/cannot be orphaned/);
    // The happy path still lands.
    expect(() =>
      deps.documents.addVersion({ documentId: "iep-ok", snapshot: { title: "OK", profile: { body: { goals: "Read 110 WPM" } } }, createdByPartyId: "casey" }),
    ).not.toThrow();
  });

  it("registerModel: one owner per type (a second, different registration throws)", () => {
    const deps = modeledDeps();
    expect(() =>
      deps.documents.registerModel({ id: IEP_DOC_TYPE, label: "Impostor", classification: "D_reference", profileSchema: IepProfile }),
    ).toThrow(/one owner per type/);
  });
});
