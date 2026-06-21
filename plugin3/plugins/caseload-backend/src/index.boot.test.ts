/**
 * The caseload aggregator end-to-end over a real boot: the spine's matter.read
 * gate enforced against REAL directory edges per persona, AND the contributor
 * ExtensionPoint exercised over HTTP (a fake module registers a contributor; its
 * cell must appear on every row). This is the seam proof — an unexercised
 * ExtensionPoint is an untested one.
 */
import { describe, it, expect } from "vitest";
import { createBackendModule, createBackendPlugin, type Principal } from "@keystone/backend-plugin-api";
import { bootTestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { matterServiceFactory, matterServiceRef, type MatterService } from "@keystone/plugin-matter-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { documentServiceFactory, documentServiceRef, type DocumentService } from "@keystone/plugin-document-backend";
import { CASELOAD_PLUGIN_ID } from "@keystone/plugin-caseload-common";
import { caseloadBackendPlugin, caseloadContributorExtensionPoint, type CaseloadRouter } from "./index.js";

const casey: Principal = { id: "casey", kind: "case_manager" };
const avery: Principal = { id: "avery", kind: "administrator" };
const pat: Principal = { id: "pat", kind: "family" };

/** A fake contributor that stamps every row with its own matterId — proves the seam. */
const probeContributorModule = createBackendModule({
  pluginId: CASELOAD_PLUGIN_ID,
  moduleId: "probe-contributor",
  register(reg) {
    reg.registerInit({
      deps: { contributors: caseloadContributorExtensionPoint },
      init({ contributors }) {
        contributors.addContributor({
          key: "iepStatus",
          enrich: ({ matterIds }) =>
            new Map(matterIds.map((id) => [id, { kind: "iepStatus" as const, label: id, tone: "info" as const }])),
        });
      },
    });
  },
});

describe("caseload list — boot + access spine + contributor seam (integration)", () => {
  it("serves each persona their own caseload, enriched by the contributor", async () => {
    let matter: MatterService | undefined;
    let dir: DirectoryService | undefined;
    const seed = createBackendPlugin({
      pluginId: "seed-probe",
      register(reg) {
        reg.registerInit({
          deps: { matter: matterServiceRef, directory: directoryServiceRef },
          init({ matter: m, directory }) {
            matter = m;
            dir = directory;
          },
        });
      },
    });

    const t = await bootTestBackend({
      features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin, probeContributorModule, seed],
    });
    try {
      // Two students; casey manages one, pat guards the other.
      matter!.createMatter({ id: "m-sam", type: "iep", title: "Sam Carter" });
      matter!.createMatter({ id: "m-ada", type: "iep", title: "Ada Lovelace" });
      dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-sam" });
      dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: "m-ada" });

      const caseyRows = await t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, casey).list.query();
      const averyRows = await t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, avery).list.query();
      const patRows = await t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, pat).list.query();

      // case_manager: only their managed matter.
      expect(caseyRows.map((r) => r.matterId)).toEqual(["m-sam"]);
      // administrator: all matters (sorted by name → Ada, Sam).
      expect(averyRows.map((r) => r.studentName)).toEqual(["Ada Lovelace", "Sam Carter"]);
      // family: only the matter they guard.
      expect(patRows.map((r) => r.matterId)).toEqual(["m-ada"]);

      // The contributor cell rode through the ExtensionPoint over HTTP.
      expect(caseyRows[0]?.cells["iepStatus"]?.label).toBe("m-sam");
      expect(averyRows.every((r) => r.cells["iepStatus"] !== undefined)).toBe(true);
    } finally {
      await t.stop();
    }
  });

  it("two contributors claiming the same key is a BOOT ERROR, not a silent clobber", async () => {
    const dup = (moduleId: string) =>
      createBackendModule({
        pluginId: CASELOAD_PLUGIN_ID,
        moduleId,
        register(reg) {
          reg.registerInit({
            deps: { contributors: caseloadContributorExtensionPoint },
            init({ contributors }) {
              contributors.addContributor({ key: "iepStatus", enrich: () => new Map() });
            },
          });
        },
      });
    await expect(
      bootTestBackend({
        features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin, dup("a"), dup("b")],
      }),
    ).rejects.toThrow(/duplicate contributor key "iepStatus"/);
  });

  it("a principal with no edges gets an empty caseload (not an error)", async () => {
    const t = await bootTestBackend({
      features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin],
    });
    try {
      const rows = await t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, { id: "nobody", kind: "case_manager" }).list.query();
      expect(rows).toEqual([]);
    } finally {
      await t.stop();
    }
  });

  it("collaborators: a grantor adds/removes; the gate + read-access hold", async () => {
    let matter: MatterService | undefined;
    let dir: DirectoryService | undefined;
    const seed = createBackendPlugin({
      pluginId: "seed-collab",
      register(reg) {
        reg.registerInit({
          deps: { matter: matterServiceRef, directory: directoryServiceRef },
          init({ matter: m, directory }) {
            matter = m;
            dir = directory;
          },
        });
      },
    });
    const t = await bootTestBackend({
      features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin, seed],
    });
    try {
      matter!.createMatter({ id: "m-sam", type: "iep", title: "Sam Carter" });
      dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-sam" });

      const caseyC = t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, casey);
      const sam: Principal = { id: "sam", kind: "special_ed_teacher" };

      // grantor (casey case-manages m-sam) adds sam (STAFF) as a collaborator.
      const after = await caseyC.addCollaborator.mutate({ matterId: "m-sam", personId: "sam", kind: "special_ed_teacher" });
      expect(after).toContainEqual({ personId: "sam", displayName: "sam", predicate: DirectoryPredicate.TEACHES }); // no person record → id fallback

      // idempotent — re-adding doesn't duplicate the edge.
      const again = await caseyC.addCollaborator.mutate({ matterId: "m-sam", personId: "sam", kind: "special_ed_teacher" });
      expect(again.filter((c) => c.personId === "sam")).toHaveLength(1);

      // sam now has matter access (the edge granted it) → sam CAN read the roster.
      expect(await t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, sam).listCollaborators.query({ matterId: "m-sam" })).toContainEqual({
        personId: "sam",
        displayName: "sam",
        predicate: DirectoryPredicate.TEACHES,
      });

      // a guardian/student kind is NOT a collaborator — it's a distinct party (use addGuardian).
      await expect(caseyC.addCollaborator.mutate({ matterId: "m-sam", personId: "pat", kind: "family" })).rejects.toMatchObject({
        data: { code: "BAD_REQUEST" },
      });
      // a non-grantor (pat, family) cannot add — server enforces the gate.
      await expect(
        t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, pat).addCollaborator.mutate({ matterId: "m-sam", personId: "x", kind: "special_ed_teacher" }),
      ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

      // grantor removes sam → the roster drops them, and sam loses read access.
      const removed = await caseyC.removeCollaborator.mutate({ matterId: "m-sam", personId: "sam", predicate: DirectoryPredicate.TEACHES });
      expect(removed.some((c) => c.personId === "sam")).toBe(false);
      await expect(
        t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, sam).listCollaborators.query({ matterId: "m-sam" }),
      ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
    } finally {
      await t.stop();
    }
  });

  it("createStudent: a case manager opens a case (wired as its manager); family denied; admin teamless", async () => {
    const t = await bootTestBackend({
      features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin],
    });
    try {
      const caseyC = t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, casey);

      // A case manager opens a new case WITH a guardian → gets the new matter id back.
      const { matterId } = await caseyC.createStudent.mutate({
        name: "Nadia Boulanger",
        guardian: { displayName: "Lili Boulanger", relationship: "mother", email: "lili@x.k12" },
      });
      expect(matterId).toBeTruthy();

      // The creator is wired onto the case (CASE_MANAGES) → it's on their caseload now,
      // and shows as the (sole) collaborator — guardians live in their own roster, NOT here.
      const caseyRows = await caseyC.list.query();
      expect(caseyRows.find((r) => r.studentName === "Nadia Boulanger")?.matterId).toBe(matterId);
      const team = await caseyC.listCollaborators.query({ matterId });
      expect(team).toEqual([{ personId: "casey", displayName: "casey", predicate: DirectoryPredicate.CASE_MANAGES }]);
      // The guardian is on the FAMILY roster, a new family person with the relationship.
      const family = await caseyC.listGuardians.query({ matterId });
      expect(family).toHaveLength(1);
      expect(family[0]).toMatchObject({ displayName: "Lili Boulanger", email: "lili@x.k12", relationship: "mother" });

      // The new guardian is now a pickable candidate (active family person).
      const candidates = await caseyC.listGuardianCandidates.query();
      const lili = candidates.find((c) => c.displayName === "Lili Boulanger");
      expect(lili).toBeDefined();

      // Opening a SIBLING's case reusing that existing guardian by personId must NOT
      // duplicate the person — the same family person is wired onto the new matter.
      const before = candidates.length;
      const { matterId: sibling } = await caseyC.createStudent.mutate({
        name: "Lili Boulanger Jr",
        guardian: { personId: lili!.id, relationship: "mother" },
      });
      const after = await caseyC.listGuardianCandidates.query();
      expect(after).toHaveLength(before); // reused — no new family person minted
      expect((await caseyC.listGuardians.query({ matterId: sibling }))[0]?.personId).toBe(lili!.id);

      // A family persona cannot create OR list candidates — matterCreatePolicy gates both.
      const patC = t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, pat);
      await expect(patC.createStudent.mutate({ name: "Should Fail" })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      await expect(patC.listGuardianCandidates.query()).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

      // An administrator may create WITHOUT a guardian (optional), and is NOT wired as a
      // case manager (blanket access, no mapped predicate) — the case is teamless.
      const averyC = t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, avery);
      const { matterId: adminMatter } = await averyC.createStudent.mutate({ name: "Clara Schumann" });
      expect(await averyC.listCollaborators.query({ matterId: adminMatter })).toEqual([]);
    } finally {
      await t.stop();
    }
  });

  it("guardians: add (existing|new), change the relationship, remove — grantor-gated", async () => {
    const t = await bootTestBackend({
      features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin],
    });
    try {
      const caseyC = t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, casey);
      const { matterId } = await caseyC.createStudent.mutate({ name: "Tabitha Tran" });

      // Add a NEW guardian → on the family roster with the relationship.
      let family = await caseyC.addGuardian.mutate({ matterId, displayName: "Bo Tran", relationship: "father", email: "bo@x.k12" });
      expect(family).toHaveLength(1);
      const bo = family[0]!;
      expect(bo).toMatchObject({ displayName: "Bo Tran", relationship: "father" });

      // CHANGE the relationship (the editable attribute) — patched in place.
      family = await caseyC.updateGuardianRelationship.mutate({ matterId, personId: bo.personId, relationship: "legal_guardian" });
      expect(family.find((g) => g.personId === bo.personId)?.relationship).toBe("legal_guardian");

      // A family persona may NOT manage the family — collaboratorGrantPolicy gates mutations.
      const patC = t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, pat);
      await expect(patC.addGuardian.mutate({ matterId, displayName: "Sneaky", relationship: "other" })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

      // REMOVE the guardian (ends the edge) → the family roster is empty again.
      family = await caseyC.removeGuardian.mutate({ matterId, personId: bo.personId });
      expect(family).toEqual([]);
    } finally {
      await t.stop();
    }
  });

  it("student demographics: null defaults, grantor patch MERGES, family persona gated", async () => {
    const t = await bootTestBackend({
      features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin],
    });
    try {
      const caseyC = t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, casey);
      const { matterId } = await caseyC.createStudent.mutate({ name: "Demi Graphic" });

      // Unset demographics read as nulls (name = the matter title).
      expect(await caseyC.getStudent.query({ matterId })).toEqual({ matterId, name: "Demi Graphic", grade: null, dateOfBirth: null, studentId: null });

      // Patch a subset → set; the rest stay null.
      let s = await caseyC.updateStudent.mutate({ matterId, grade: "3", studentId: "S-100" });
      expect(s).toMatchObject({ grade: "3", studentId: "S-100", dateOfBirth: null });

      // A second patch MERGES (adds DOB; preserves grade + id — not a replace).
      s = await caseyC.updateStudent.mutate({ matterId, dateOfBirth: "2017-04-02" });
      expect(s).toMatchObject({ grade: "3", studentId: "S-100", dateOfBirth: "2017-04-02" });

      // A family persona cannot edit — collaboratorGrantPolicy gates the mutation.
      await expect(
        t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, pat).updateStudent.mutate({ matterId, grade: "9" }),
      ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
    } finally {
      await t.stop();
    }
  });

  it("people registry: admin-gated CRUD; create persists; soft-deactivate keeps the row; non-admin FORBIDDEN", async () => {
    const t = await bootTestBackend({
      features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin],
    });
    try {
      const averyC = t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, avery); // administrator

      // Empty to start.
      expect((await averyC.listPeople.query({ page: 1, pageSize: 25 })).total).toBe(0);

      // Admin creates a person → it persists and lists.
      const created = await averyC.createPerson.mutate({ displayName: "Lin Lovelace", kind: "family", email: "lin@x.k12" });
      expect(created).toMatchObject({ displayName: "Lin Lovelace", kind: "family", active: true });
      const listed = await averyC.listPeople.query({ page: 1, pageSize: 25 });
      expect(listed.total).toBe(1);
      expect(listed.people[0]?.id).toBe(created.id);

      // Soft delete: updatePerson active:false keeps the row (still counted).
      const deactivated = await averyC.updatePerson.mutate({ id: created.id, active: false });
      expect(deactivated.active).toBe(false);
      expect((await averyC.listPeople.query({ page: 1, pageSize: 25 })).total).toBe(1);

      // Unknown id → NOT_FOUND.
      await expect(averyC.updatePerson.mutate({ id: "ghost", displayName: "x" })).rejects.toMatchObject({ data: { code: "NOT_FOUND" } });

      // A case manager (not admin) is FORBIDDEN on every people endpoint — server gate.
      const caseyC = t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, casey);
      await expect(caseyC.listPeople.query({ page: 1, pageSize: 25 })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      await expect(caseyC.createPerson.mutate({ displayName: "Nope", kind: "family" })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      await expect(t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, pat).createPerson.mutate({ displayName: "Nope", kind: "family" })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });
    } finally {
      await t.stop();
    }
  });

  it("rejects a truly unauthenticated caller (no persona header → UNAUTHORIZED)", async () => {
    const t = await bootTestBackend({
      features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin],
    });
    try {
      // Hit the mounted tRPC route directly, WITHOUT the x-keystone-persona header,
      // so the context resolves no principal → protectedProcedure must reject.
      const res = await t.backend.app.fetch(
        new Request(`http://localhost/api/${CASELOAD_PLUGIN_ID}/trpc/list`),
      );
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(JSON.stringify(await res.json())).toMatch(/UNAUTHORIZED/);
    } finally {
      await t.stop();
    }
  });

  it("documents: lists docs of record, excludes the conversation, FERPA-gates per persona", async () => {
    let matter: MatterService | undefined;
    let dir: DirectoryService | undefined;
    let docs: DocumentService | undefined;
    const seed = createBackendPlugin({
      pluginId: "seed-docs",
      register(reg) {
        reg.registerInit({
          deps: { matter: matterServiceRef, directory: directoryServiceRef, documents: documentServiceRef },
          init({ matter: m, directory, documents }) {
            matter = m;
            dir = directory;
            docs = documents;
          },
        });
      },
    });
    const t = await bootTestBackend({
      features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin, seed],
    });
    try {
      matter!.createMatter({ id: "m-sam", type: "iep", title: "Sam Carter" });
      dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-sam" });
      dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: "m-sam" });

      const doc = (id: string, type: string, state: string) =>
        docs!.createDocument({ id, matterId: "m-sam", type, title: id, state, source: "school", authorPartyId: "casey" });
      // Records of varied state: a DRAFT iep (pre-share), a SENT notice + an
      // ACKNOWLEDGED pwn (post-share). Plus a message — the conversation, NOT a file.
      doc("iep-sam", "iep", "draft");
      doc("notice-sam", "meeting_notice", "sent");
      doc("pwn-sam", "pwn", "acknowledged");
      doc("msg-sam", "message", "sent");

      const caseyDocs = await t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, casey).documents.query({ matterId: "m-sam" });
      // Staff: every document OF RECORD (the draft IEP included) — but NEVER the message.
      expect(caseyDocs.map((d) => d.id).sort()).toEqual(["iep-sam", "notice-sam", "pwn-sam"]);
      expect(caseyDocs.some((d) => d.type === "message")).toBe(false);
      // The row carries the author of record + state for the file-room display.
      expect(caseyDocs.find((d) => d.id === "iep-sam")).toMatchObject({ type: "iep", authorPartyId: "casey", state: "draft" });

      // Family: FERPA — only POST-SHARE records; the draft IEP is hidden, message excluded.
      const patDocs = await t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, pat).documents.query({ matterId: "m-sam" });
      expect(patDocs.map((d) => d.id).sort()).toEqual(["notice-sam", "pwn-sam"]);
      expect(patDocs.some((d) => d.id === "iep-sam")).toBe(false);

      // A non-member is denied the whole list (the matter-read outer gate).
      await expect(
        t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, { id: "stranger", kind: "case_manager" }).documents.query({ matterId: "m-sam" }),
      ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
    } finally {
      await t.stop();
    }
  });

  it("documentHistory: returns a doc's version chain oldest-first, FERPA-gated; NOT_FOUND off-list", async () => {
    let matter: MatterService | undefined;
    let dir: DirectoryService | undefined;
    let docs: DocumentService | undefined;
    const seed = createBackendPlugin({
      pluginId: "seed-history",
      register(reg) {
        reg.registerInit({
          deps: { matter: matterServiceRef, directory: directoryServiceRef, documents: documentServiceRef },
          init({ matter: m, directory, documents }) {
            matter = m;
            dir = directory;
            docs = documents;
          },
        });
      },
    });
    const t = await bootTestBackend({
      features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin, seed],
    });
    try {
      matter!.createMatter({ id: "m-sam", type: "iep", title: "Sam Carter" });
      dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-sam" });
      dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: "m-sam" });

      // A DRAFT iep with two content versions; a SENT notice with one; a message (non-record).
      docs!.createDocument({ id: "iep-sam", matterId: "m-sam", type: "iep", title: "IEP", state: "draft", source: "school", authorPartyId: "casey" });
      docs!.addVersion({ documentId: "iep-sam", snapshot: {}, changeSummary: "Created", createdByPartyId: "casey", at: "2026-01-01T00:00:00.000Z" });
      docs!.addVersion({ documentId: "iep-sam", snapshot: {}, changeSummary: "Updated sections", createdByPartyId: "casey", at: "2026-02-01T00:00:00.000Z" });
      docs!.createDocument({ id: "notice-sam", matterId: "m-sam", type: "meeting_notice", title: "Notice", state: "sent", source: "school", authorPartyId: "casey" });
      docs!.addVersion({ documentId: "notice-sam", snapshot: {}, changeSummary: "Created", createdByPartyId: "casey", at: "2026-01-15T00:00:00.000Z" });
      docs!.createDocument({ id: "msg-sam", matterId: "m-sam", type: "message", title: "hi", state: "sent", source: "school", authorPartyId: "casey" });

      const caseyC = t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, casey);
      // Staff reads the chain oldest-first, with summaries + authors.
      const iepHistory = await caseyC.documentHistory.query({ documentId: "iep-sam" });
      expect(iepHistory.map((v) => v.versionN)).toEqual([1, 2]);
      expect(iepHistory.map((v) => v.changeSummary)).toEqual(["Created", "Updated sections"]);
      expect(iepHistory[1]).toMatchObject({ createdByPartyId: "casey" });

      // FERPA: family cannot read the DRAFT IEP's history (pre-share) …
      await expect(
        t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, pat).documentHistory.query({ documentId: "iep-sam" }),
      ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      // … but CAN read the SENT notice's history (post-share).
      expect((await t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, pat).documentHistory.query({ documentId: "notice-sam" })).map((v) => v.versionN)).toEqual([1]);

      // A non-record document (the conversation) is NOT_FOUND, never its history.
      await expect(caseyC.documentHistory.query({ documentId: "msg-sam" })).rejects.toMatchObject({ data: { code: "NOT_FOUND" } });
      // A missing id is NOT_FOUND.
      await expect(caseyC.documentHistory.query({ documentId: "ghost" })).rejects.toMatchObject({ data: { code: "NOT_FOUND" } });
    } finally {
      await t.stop();
    }
  });

  it("documentDiff: a version's redline vs its predecessor, FERPA-gated; v1 empty; NOT_FOUND off-list", async () => {
    let matter: MatterService | undefined;
    let dir: DirectoryService | undefined;
    let docs: DocumentService | undefined;
    const seed = createBackendPlugin({
      pluginId: "seed-diff",
      register(reg) {
        reg.registerInit({
          deps: { matter: matterServiceRef, directory: directoryServiceRef, documents: documentServiceRef },
          init({ matter: m, directory, documents }) {
            matter = m;
            dir = directory;
            docs = documents;
          },
        });
      },
    });
    const t = await bootTestBackend({
      features: [matterServiceFactory, directoryServiceFactory, workflowServiceFactory, documentServiceFactory, caseloadBackendPlugin, seed],
    });
    try {
      matter!.createMatter({ id: "m-sam", type: "iep", title: "Sam Carter" });
      dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-sam" });
      dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: "m-sam" });

      // A SENT (post-share) iep with two EVOLVING snapshots so the redline is real.
      docs!.createDocument({ id: "iep-sam", matterId: "m-sam", type: "iep", title: "IEP", state: "active", source: "school", authorPartyId: "casey" });
      docs!.addVersion({ documentId: "iep-sam", snapshot: { title: "IEP", profile: { body: { plaafp: "old" } } }, changeSummary: "Created", createdByPartyId: "casey", at: "2026-01-01T00:00:00.000Z" });
      docs!.addVersion({ documentId: "iep-sam", snapshot: { title: "IEP", profile: { body: { plaafp: "new", goals: "added" } } }, changeSummary: "Edit", createdByPartyId: "casey", at: "2026-02-01T00:00:00.000Z" });

      const caseyC = t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, casey);
      // v2 vs v1: plaafp changed, goals added — the truthful redline.
      const v2 = await caseyC.documentDiff.query({ documentId: "iep-sam", versionN: 2 });
      expect(v2.baseVersionN).toBe(1);
      expect(v2.fields).toEqual([
        { path: "profile.body.goals", kind: "added", before: null, after: "added" },
        { path: "profile.body.plaafp", kind: "changed", before: "old", after: "new" },
      ]);
      // v1 is the creation version — no base, empty redline (initial content).
      const v1 = await caseyC.documentDiff.query({ documentId: "iep-sam", versionN: 1 });
      expect(v1.baseVersionN).toBeNull();
      expect(v1.fields).toEqual([]);

      // A missing version is NOT_FOUND.
      await expect(caseyC.documentDiff.query({ documentId: "iep-sam", versionN: 9 })).rejects.toMatchObject({ data: { code: "NOT_FOUND" } });

      // FERPA still holds on the diff: a DRAFT doc's redline is hidden from family.
      docs!.createDocument({ id: "draft-sam", matterId: "m-sam", type: "iep", title: "Draft", state: "draft", source: "school", authorPartyId: "casey" });
      docs!.addVersion({ documentId: "draft-sam", snapshot: {}, changeSummary: "Created", createdByPartyId: "casey", at: "2026-03-01T00:00:00.000Z" });
      await expect(
        t.client<CaseloadRouter>(CASELOAD_PLUGIN_ID, pat).documentDiff.query({ documentId: "draft-sam", versionN: 1 }),
      ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

      // A non-record document is NOT_FOUND, never its diff.
      docs!.createDocument({ id: "msg-sam", matterId: "m-sam", type: "message", title: "hi", state: "sent", source: "school", authorPartyId: "casey" });
      await expect(caseyC.documentDiff.query({ documentId: "msg-sam", versionN: 1 })).rejects.toMatchObject({ data: { code: "NOT_FOUND" } });
    } finally {
      await t.stop();
    }
  });
});
