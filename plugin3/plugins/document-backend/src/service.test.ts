/**
 * DocumentService CRUD + versioning against real SQLite. Focus: profile/snapshot
 * JSON round-trip, the per-document version numbering (max+1, starts at 1),
 * version ordering, the batch list (one query, every matter present, newest
 * first), and that addVersion bumps the document's updatedAt.
 */
import { describe, it, expect, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { createDocumentService, ensureDocumentTables, type DocumentService } from "./service.js";
import type { CreateDocumentInput } from "@keystone/plugin-document-common";

function setup(): DocumentService {
  const db = drizzle(new Database(":memory:"));
  ensureDocumentTables(db);
  return createDocumentService(db);
}

const base: CreateDocumentInput = {
  id: "d-1",
  matterId: "m-1",
  type: "pwn",
  title: "PWN for Sam",
  state: "draft",
  source: "composer",
  authorPartyId: "casey",
};

let svc: DocumentService;
beforeEach(() => {
  svc = setup();
});

describe("DocumentService — documents", () => {
  it("creates with defaults (profile {}, previewLine '') and round-trips through SQLite", () => {
    const d = svc.createDocument(base);
    expect(d).toMatchObject({ id: "d-1", matterId: "m-1", type: "pwn", state: "draft", authorPartyId: "casey" });
    expect(d.profile).toEqual({});
    expect(d.previewLine).toBe("");
    expect(svc.getDocument("d-1")).toEqual(d);
  });

  it("round-trips a populated profile blob", () => {
    svc.createDocument({ ...base, profile: { fields: { reason: "eval" }, n: 2 } });
    expect(svc.getDocument("d-1")?.profile).toEqual({ fields: { reason: "eval" }, n: 2 });
  });

  it("updateDocumentState / updateDocumentProfile persist and honor an explicit `at`", () => {
    svc.createDocument(base);
    svc.updateDocumentState("d-1", "sent", "2026-03-03T00:00:00.000Z");
    expect(svc.getDocument("d-1")?.state).toBe("sent");
    expect(svc.getDocument("d-1")?.updatedAt).toBe("2026-03-03T00:00:00.000Z"); // `at` honored
    svc.updateDocumentProfile("d-1", { reason: "moved" }, "2026-04-04T00:00:00.000Z");
    expect(svc.getDocument("d-1")?.profile).toEqual({ reason: "moved" });
    expect(svc.getDocument("d-1")?.updatedAt).toBe("2026-04-04T00:00:00.000Z");
  });

  it("listAllDocuments returns every document newest-first; counts 0 on empty", () => {
    expect(svc.countDocuments()).toBe(0); // the ?? 0 fallback
    expect(svc.listAllDocuments()).toEqual([]);
    svc.createDocument({ ...base, id: "d-1", updatedAt: "2026-01-01T00:00:00.000Z" });
    svc.createDocument({ ...base, id: "d-2", matterId: "m-2", updatedAt: "2026-02-01T00:00:00.000Z" });
    expect(svc.listAllDocuments().map((d) => d.id)).toEqual(["d-2", "d-1"]); // desc updatedAt across matters
  });

  it("lists for a matter newest-updated first; batch lists every requested matter; counts", () => {
    svc.createDocument({ ...base, id: "d-1", matterId: "m-1", updatedAt: "2026-01-01T00:00:00.000Z" });
    svc.createDocument({ ...base, id: "d-2", matterId: "m-1", updatedAt: "2026-02-01T00:00:00.000Z" });
    svc.createDocument({ ...base, id: "d-3", matterId: "m-2" });
    expect(svc.listDocumentsForMatter("m-1").map((d) => d.id)).toEqual(["d-2", "d-1"]); // desc updatedAt
    const map = svc.listDocumentsForMatters(["m-1", "m-2", "m-empty"]);
    expect(map.get("m-1")?.map((d) => d.id)).toEqual(["d-2", "d-1"]);
    expect(map.get("m-2")?.map((d) => d.id)).toEqual(["d-3"]);
    expect(map.get("m-empty")).toEqual([]);
    expect(svc.countDocuments()).toBe(3);
  });

  it("batch list of empty input is an empty map; getDocument of a ghost is undefined", () => {
    expect(svc.listDocumentsForMatters([]).size).toBe(0);
    expect(svc.getDocument("ghost")).toBeUndefined();
  });

  it("getDocuments batch-fetches in caller order and drops misses; [] for empty input", () => {
    svc.createDocument({ ...base, id: "d-1" });
    svc.createDocument({ ...base, id: "d-2" });
    expect(svc.getDocuments([])).toEqual([]);
    // requested order preserved (d-2 before d-1); the ghost id is dropped, not undefined
    expect(svc.getDocuments(["d-2", "ghost", "d-1"]).map((d) => d.id)).toEqual(["d-2", "d-1"]);
  });
});

describe("DocumentService — versions", () => {
  beforeEach(() => svc.createDocument(base));

  it("numbers versions per-document starting at 1, monotonically", () => {
    const v1 = svc.addVersion({ documentId: "d-1", snapshot: { a: 1 }, createdByPartyId: "casey" });
    const v2 = svc.addVersion({ documentId: "d-1", snapshot: { a: 2 }, createdByPartyId: "casey" });
    expect(v1.versionN).toBe(1);
    expect(v2.versionN).toBe(2);
    expect(v1.id).toBe("d-1-v1");
    expect(v2.id).toBe("d-1-v2");
  });

  it("numbers independently per document", () => {
    svc.createDocument({ ...base, id: "d-2" });
    svc.addVersion({ documentId: "d-1", snapshot: {}, createdByPartyId: "x" });
    const d2v1 = svc.addVersion({ documentId: "d-2", snapshot: {}, createdByPartyId: "x" });
    expect(d2v1.versionN).toBe(1); // d-2's first, not 2
  });

  it("round-trips the snapshot JSON and lists in versionN order", () => {
    svc.addVersion({ documentId: "d-1", snapshot: { step: "b" }, changeSummary: "second", createdByPartyId: "casey" });
    svc.addVersion({ documentId: "d-1", snapshot: { step: "a" }, createdByPartyId: "casey" });
    const versions = svc.listVersionsForDocument("d-1");
    expect(versions.map((v) => v.versionN)).toEqual([1, 2]);
    expect(versions[0]?.snapshot).toEqual({ step: "b" });
    expect(versions[0]?.changeSummary).toBe("second");
    expect(versions[1]?.changeSummary).toBeNull();
  });

  it("addVersion bumps the document's updatedAt", () => {
    svc.addVersion({ documentId: "d-1", snapshot: {}, createdByPartyId: "casey", at: "2026-09-09T00:00:00.000Z" });
    expect(svc.getDocument("d-1")?.updatedAt).toBe("2026-09-09T00:00:00.000Z");
  });
});

describe("DocumentService — signatures (§300.321(a)(4))", () => {
  beforeEach(() => svc.createDocument({ ...base, type: "iep" }));

  it("provisions a requirement (idempotent), then signs it ONCE with a posture", () => {
    const req = svc.createSignatureRequirement({ documentId: "d-1", partyId: "pat", role: "parent" });
    expect(req).toMatchObject({ id: "d-1-pat-parent", partyId: "pat", role: "parent", signedAt: null, posture: null });
    // idempotent: re-provisioning returns the same (unsigned) slot, no reset
    expect(svc.createSignatureRequirement({ documentId: "d-1", partyId: "pat", role: "parent" }).id).toBe("d-1-pat-parent");

    const signed = svc.signDocument({ documentId: "d-1", partyId: "pat", role: "parent", posture: "agree" });
    expect(signed?.posture).toBe("agree");
    expect(signed?.signedAt).toBeTypeOf("string");
  });

  it("a slot can only be signed ONCE (a second sign is a no-op → undefined; posture preserved)", () => {
    svc.createSignatureRequirement({ documentId: "d-1", partyId: "pat", role: "parent" });
    svc.signDocument({ documentId: "d-1", partyId: "pat", role: "parent", posture: "agree" });
    const second = svc.signDocument({ documentId: "d-1", partyId: "pat", role: "parent", posture: "disagree" });
    expect(second).toBeUndefined(); // already signed — can't overwrite
    expect(svc.listSignaturesForDocument("d-1")[0]?.posture).toBe("agree"); // original posture stands
  });

  it("signing a non-existent slot returns undefined; lists all slots for a document", () => {
    expect(svc.signDocument({ documentId: "d-1", partyId: "ghost", role: "parent", posture: "agree" })).toBeUndefined();
    svc.createSignatureRequirement({ documentId: "d-1", partyId: "pat", role: "parent" });
    svc.createSignatureRequirement({ documentId: "d-1", partyId: "casey", role: "lea_representative" });
    expect(svc.listSignaturesForDocument("d-1").map((s) => s.role).sort()).toEqual(["lea_representative", "parent"]);
  });

  it("binds the signature to the document's HEAD version at sign time (null while unsigned)", () => {
    svc.addVersion({ documentId: "d-1", snapshot: { v: 1 }, createdByPartyId: "casey" });
    svc.addVersion({ documentId: "d-1", snapshot: { v: 2 }, createdByPartyId: "casey" });
    const req = svc.createSignatureRequirement({ documentId: "d-1", partyId: "pat", role: "parent" });
    expect(req.signedVersionN).toBeNull(); // not bound at provision time
    const signed = svc.signDocument({ documentId: "d-1", partyId: "pat", role: "parent", posture: "agree" });
    expect(signed?.signedVersionN).toBe(2); // bound to HEAD (v2) at sign time
  });

  it("acts are APPEND-ONLY: a stale signing can be RE-SIGNED (new act, new binding); the record keeps both", () => {
    svc.addVersion({ documentId: "d-1", snapshot: { v: 1 }, createdByPartyId: "casey" });
    svc.createSignatureRequirement({ documentId: "d-1", partyId: "pat", role: "parent" });
    svc.signDocument({ documentId: "d-1", partyId: "pat", role: "parent", posture: "agree", at: "2026-01-01T00:00:00.000Z" });
    // The amendment: a new version the signing does NOT cover → stale → re-signable.
    svc.addVersion({ documentId: "d-1", snapshot: { v: 2 }, createdByPartyId: "casey" });
    expect(svc.listSignaturesForDocument("d-1")[0]).toMatchObject({ stale: true, signedVersionN: 1 });
    const resigned = svc.signDocument({ documentId: "d-1", partyId: "pat", role: "parent", posture: "agree_with_exceptions" });
    expect(resigned).toMatchObject({ stale: false, signedVersionN: 2, posture: "agree_with_exceptions" });
    // Both acts remain — history never rewrites.
    const acts = svc.listSignatureActsForDocument("d-1");
    expect(acts.map((a) => [a.kind, a.signedVersionN])).toEqual([["signed", 1], ["signed", 2]]);
  });

  it("revocation APPENDS: the slot reads open again, the prior signing stays in the record, re-sign works", () => {
    svc.addVersion({ documentId: "d-1", snapshot: {}, createdByPartyId: "casey" });
    svc.createSignatureRequirement({ documentId: "d-1", partyId: "pat", role: "parent" });
    svc.signDocument({ documentId: "d-1", partyId: "pat", role: "parent", posture: "agree" });
    const revoked = svc.revokeSignature({ documentId: "d-1", partyId: "pat", role: "parent", at: "2026-02-01T00:00:00.000Z" });
    expect(revoked).toMatchObject({ signedAt: null, posture: null, stale: false, revokedAt: "2026-02-01T00:00:00.000Z" });
    // Nothing to revoke twice; signing again opens a fresh act.
    expect(svc.revokeSignature({ documentId: "d-1", partyId: "pat", role: "parent" })).toBeUndefined();
    const reSigned = svc.signDocument({ documentId: "d-1", partyId: "pat", role: "parent", posture: "agree" });
    expect(reSigned?.signedAt).toBeTypeOf("string");
    expect(reSigned?.revokedAt).toBeNull(); // the withdraw is history, not the current state
    expect(svc.listSignatureActsForDocument("d-1").map((a) => a.kind)).toEqual(["signed", "revoked", "signed"]);
  });

  it("revoking an unsigned slot (or a missing one) is undefined — never a phantom act", () => {
    svc.createSignatureRequirement({ documentId: "d-1", partyId: "pat", role: "parent" });
    expect(svc.revokeSignature({ documentId: "d-1", partyId: "pat", role: "parent" })).toBeUndefined();
    expect(svc.revokeSignature({ documentId: "d-1", partyId: "ghost", role: "parent" })).toBeUndefined();
    expect(svc.listSignatureActsForDocument("d-1")).toHaveLength(0);
  });

  it("a signed version is FROZEN: a later edit appends a version the old signature does NOT cover; a fresh slot binds to the new HEAD", () => {
    svc.addVersion({ documentId: "d-1", snapshot: { v: 1 }, createdByPartyId: "casey" });
    svc.addVersion({ documentId: "d-1", snapshot: { v: 2 }, createdByPartyId: "casey" });
    svc.createSignatureRequirement({ documentId: "d-1", partyId: "pat", role: "parent" });
    svc.signDocument({ documentId: "d-1", partyId: "pat", role: "parent", posture: "agree" }); // covers v2

    // A later revision — the "amendment" that needs new signatures.
    svc.addVersion({ documentId: "d-1", snapshot: { v: 3 }, createdByPartyId: "casey" });
    const pat = svc.listSignaturesForDocument("d-1").find((s) => s.partyId === "pat");
    expect(pat?.signedVersionN).toBe(2); // pat's signature is STILL bound to v2 — it did not follow HEAD

    // A new signer signing now binds to the current HEAD (v3), not v2.
    svc.createSignatureRequirement({ documentId: "d-1", partyId: "casey", role: "case_manager" });
    const casey = svc.signDocument({ documentId: "d-1", partyId: "casey", role: "case_manager", posture: "agree" });
    expect(casey?.signedVersionN).toBe(3);
  });

  it("signing a document with no versions yet leaves the binding null (defensive, never throws)", () => {
    svc.createSignatureRequirement({ documentId: "d-1", partyId: "pat", role: "parent" });
    const signed = svc.signDocument({ documentId: "d-1", partyId: "pat", role: "parent", posture: "agree" });
    expect(signed?.signedAt).toBeTypeOf("string");
    expect(signed?.signedVersionN).toBeNull();
  });

  it("batch-lists signatures grouped by document (one query); every requested id present, [] for misses", () => {
    svc.createDocument({ ...base, id: "d-2", type: "iep" });
    svc.createSignatureRequirement({ documentId: "d-1", partyId: "pat", role: "parent" });
    svc.createSignatureRequirement({ documentId: "d-1", partyId: "casey", role: "case_manager" });
    svc.createSignatureRequirement({ documentId: "d-2", partyId: "fam", role: "parent" });
    const map = svc.listSignaturesForDocuments(["d-1", "d-2", "d-ghost"]);
    expect(map.get("d-1")?.map((s) => s.role).sort()).toEqual(["case_manager", "parent"]);
    expect(map.get("d-2")?.map((s) => s.role)).toEqual(["parent"]);
    expect(map.get("d-ghost")).toEqual([]); // requested but absent → empty, not missing
    expect(svc.listSignaturesForDocuments([]).size).toBe(0);
  });
});
