/**
 * DirectoryService against real SQLite. The load-bearing surface is the
 * TEMPORAL-active filter (FERPA: a revoked/expired/not-yet-started edge must NOT
 * be returned, so it can't grant) and the subject/predicate/object scoping.
 * Times are passed explicitly so the assertions are deterministic.
 */
import { describe, it, expect, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { createDirectoryService, ensureDirectoryTables, type DirectoryService } from "./service.js";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";

const AT = "2026-06-01T00:00:00.000Z";
const GUARDIAN = DirectoryPredicate.GUARDIAN_OF;

function setup(): DirectoryService {
  const db = drizzle(new Database(":memory:"));
  ensureDirectoryTables(db);
  return createDirectoryService(db);
}

let svc: DirectoryService;
beforeEach(() => {
  svc = setup();
});

describe("DirectoryService — add / read", () => {
  it("adds an open edge and returns it as the rights triple for the subject", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9" });
    expect(svc.edgesForSubject("pat", AT)).toEqual([{ predicate: GUARDIAN, subject: "pat", object: "m-9" }]);
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", AT)).toBe(true);
  });

  it("generates an id when omitted; preserves an explicit one", () => {
    const a = svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9" });
    expect(a.id).toMatch(/.{8,}/);
    const b = svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-10", id: "edge-x" });
    expect(b.id).toBe("edge-x");
  });

  it("scopes by subject, predicate, and object", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9" });
    expect(svc.edgesForSubject("someone-else", AT)).toEqual([]);
    expect(svc.hasEdge(GUARDIAN, "pat", "m-OTHER", AT)).toBe(false); // wrong object
    expect(svc.hasEdge(DirectoryPredicate.CASE_MANAGES, "pat", "m-9", AT)).toBe(false); // wrong predicate
    expect(svc.hasEdge(GUARDIAN, "not-pat", "m-9", AT)).toBe(false); // wrong subject
  });

  it("round-trips relationship attributes (defaults to {} when none given)", () => {
    const withAttrs = svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9", attributes: { relationship: "mother" } });
    expect(withAttrs.attributes).toEqual({ relationship: "mother" });
    const bare = svc.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-9" });
    expect(bare.attributes).toEqual({});
  });

  it("relationshipsForObject returns FULL active edges (with attributes) for the object", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9", attributes: { relationship: "mother" } });
    svc.addEdge({ predicate: GUARDIAN, subject: "old", object: "m-9", endAt: "2026-05-01T00:00:00.000Z" }); // expired
    const rels = svc.relationshipsForObject("m-9", AT);
    expect(rels).toHaveLength(1); // not the expired one
    expect(rels[0]).toMatchObject({ subject: "pat", predicate: GUARDIAN, attributes: { relationship: "mother" } });
  });

  it("updateEdgeAttributes MERGES into the active edge (patch, not replace) and reports the change count", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9", attributes: { relationship: "mother" } });
    const changed = svc.updateEdgeAttributes(GUARDIAN, "pat", "m-9", { relationship: "legal_guardian" });
    expect(changed).toBe(1);
    expect(svc.relationshipsForObject("m-9", AT)[0]?.attributes).toEqual({ relationship: "legal_guardian" });
    // No matching active edge → no-op (0 changed).
    expect(svc.updateEdgeAttributes(GUARDIAN, "ghost", "m-9", { relationship: "father" })).toBe(0);
  });

  it("edgesForObject returns the matter's members (active edges to the object only)", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9" });
    svc.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-9" });
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-OTHER" }); // different matter
    svc.addEdge({ predicate: GUARDIAN, subject: "old", object: "m-9", endAt: "2026-05-01T00:00:00.000Z" }); // expired
    const members = svc.edgesForObject("m-9", AT).map((e) => e.subject).sort();
    expect(members).toEqual(["casey", "pat"]); // not m-OTHER, not the expired "old"
  });
});

describe("DirectoryService — temporal validity (FERPA: inactive edges never returned)", () => {
  it("excludes a not-yet-started edge", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9", startAt: "2026-07-01T00:00:00.000Z" });
    expect(svc.edgesForSubject("pat", AT)).toEqual([]);
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", AT)).toBe(false);
  });

  it("excludes an expired edge", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9", endAt: "2026-05-01T00:00:00.000Z" });
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", AT)).toBe(false);
  });

  it("includes an edge whose window contains `at`", () => {
    svc.addEdge({
      predicate: GUARDIAN,
      subject: "pat",
      object: "m-9",
      startAt: "2026-05-01T00:00:00.000Z",
      endAt: "2026-07-01T00:00:00.000Z",
    });
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", AT)).toBe(true);
  });

  it("treats endAt == at as already inactive (half-open window), startAt == at as active", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-end", endAt: AT });
    expect(svc.hasEdge(GUARDIAN, "pat", "m-end", AT)).toBe(false); // endAt <= at → inactive
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-start", startAt: AT });
    expect(svc.hasEdge(GUARDIAN, "pat", "m-start", AT)).toBe(true); // startAt <= at → active
  });

  it("excludes an edge starting one tick in the future (tight startAt boundary)", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9", startAt: "2026-06-01T00:00:00.001Z" });
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", AT)).toBe(false); // startAt > at by 1ms → not started
  });

  it("normalizes a non-canonical timestamp on write so lexical comparison stays sound", () => {
    // An offset-form expiry (same instant as AT) must read INACTIVE, not active —
    // the lexical-comparison fail-open this normalization closes.
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9", endAt: "2026-06-01T00:00:00+00:00" });
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", AT)).toBe(false);
    expect(() => svc.addEdge({ predicate: GUARDIAN, subject: "x", object: "y", startAt: "not-a-date" })).toThrow(
      /invalid timestamp/,
    );
  });

  it("defaults `at` to now (an open edge is active without an explicit time)", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9" });
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9")).toBe(true);
  });
});

describe("DirectoryService — revocation (endEdge)", () => {
  it("ends an active edge so it stops granting after the revocation instant", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9" });
    const before = "2026-05-01T00:00:00.000Z";
    const ended = svc.endEdge(GUARDIAN, "pat", "m-9", AT);
    expect(ended).toBe(1);
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", before)).toBe(true); // active before revocation
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", AT)).toBe(false); // inactive at/after revocation
  });

  it("can SHRINK the window (earlier re-revoke) but never EXTEND it (later re-revoke is a no-op)", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9" });
    expect(svc.endEdge(GUARDIAN, "pat", "m-9", AT)).toBe(1); // ends at AT
    // later re-revoke: guard (end_at > atTime) doesn't match → cannot push end_at
    // forward / un-expire. The fail-OPEN this guard prevents.
    expect(svc.endEdge(GUARDIAN, "pat", "m-9", "2026-08-01T00:00:00.000Z")).toBe(0);
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", "2026-07-01T00:00:00.000Z")).toBe(false); // stays revoked at AT
    // earlier re-revoke: shrinks end_at to the earlier instant (more restrictive → safe).
    expect(svc.endEdge(GUARDIAN, "pat", "m-9", "2026-05-01T00:00:00.000Z")).toBe(1);
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", "2026-05-15T00:00:00.000Z")).toBe(false); // now inactive earlier too
  });

  it("revokes ALL matching active duplicates in one call (no surviving granting edge)", () => {
    // Two open guardianships for the same triple. endEdge must end BOTH — a
    // surviving duplicate would keep granting after a revocation (fail-OPEN).
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9" });
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9" });
    expect(svc.endEdge(GUARDIAN, "pat", "m-9", AT)).toBe(2);
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", AT)).toBe(false);
  });

  it("ends nothing when no matching edge exists", () => {
    expect(svc.endEdge(GUARDIAN, "ghost", "m-9", AT)).toBe(0);
  });
});

describe("DirectoryService — people registry", () => {
  it("creates a person (generated id, active by default) and reads it back", () => {
    const p = svc.createPerson({ displayName: "Casey Brooks", kind: "case_manager", email: "casey@x.k12" });
    expect(p.id).toMatch(/.{8,}/);
    expect(p.active).toBe(true);
    expect(svc.getPerson(p.id)).toEqual(p);
    // email is optional → stored null when omitted.
    const q = svc.createPerson({ displayName: "No Email", kind: "family" });
    expect(q.email).toBeNull();
  });

  it("lists people name-ordered, paged by (page,pageSize) with a total", () => {
    for (let i = 0; i < 27; i++) {
      svc.createPerson({ id: `p-${String(i).padStart(2, "0")}`, displayName: `Person ${String(i).padStart(2, "0")}`, kind: "family" });
    }
    const page1 = svc.listPeople(1, 25);
    expect(page1.total).toBe(27);
    expect(page1.people).toHaveLength(25);
    expect(page1.people[0]?.displayName).toBe("Person 00"); // name-ordered
    const page2 = svc.listPeople(2, 25);
    expect(page2.people).toHaveLength(2);
    expect(page2.people[0]?.displayName).toBe("Person 25");
  });

  it("patches a person and soft-deactivates (active:false), keeping the row", () => {
    const p = svc.createPerson({ id: "p-x", displayName: "Old Name", kind: "family", email: "old@x.k12" });
    const renamed = svc.updatePerson("p-x", { displayName: "New Name", email: "new@x.k12" });
    expect(renamed).toMatchObject({ displayName: "New Name", email: "new@x.k12", kind: "family" });
    // Soft delete: still present, just inactive.
    const deactivated = svc.updatePerson("p-x", { active: false });
    expect(deactivated?.active).toBe(false);
    expect(svc.getPerson("p-x")?.active).toBe(false);
    expect(svc.listPeople(1, 25).total).toBe(1); // retained, not removed
    void p;
  });

  it("updatePerson returns undefined for an unknown id; getPeople batches by id", () => {
    expect(svc.updatePerson("ghost", { active: false })).toBeUndefined();
    svc.createPerson({ id: "a", displayName: "A", kind: "family" });
    svc.createPerson({ id: "b", displayName: "B", kind: "case_manager" });
    expect(svc.getPeople(["a", "b", "missing"]).map((p) => p.id).sort()).toEqual(["a", "b"]);
    expect(svc.getPeople([])).toEqual([]);
  });

  it("listActivePeopleByKind returns only active people of that kind, name-ordered", () => {
    svc.createPerson({ id: "g1", displayName: "Robin Rivera", kind: "family" });
    svc.createPerson({ id: "g2", displayName: "Ada Kim", kind: "family" });
    svc.createPerson({ id: "cm", displayName: "Casey Brooks", kind: "case_manager" }); // wrong kind
    svc.createPerson({ id: "g3", displayName: "Zed Gone", kind: "family", active: false }); // inactive
    expect(svc.listActivePeopleByKind("family").map((p) => p.displayName)).toEqual(["Ada Kim", "Robin Rivera"]);
  });
});

describe("DirectoryService — provenance (the interop seam)", () => {
  it("rows default to manual; provenance round-trips on people and edges", () => {
    const p = svc.createPerson({ id: "manual-1", displayName: "Hand Made", kind: "family" });
    expect(p).toMatchObject({ source: "manual", externalId: null, syncedAt: null });
    const synced = svc.createPerson({
      id: "or-1",
      displayName: "From SIS",
      kind: "student",
      source: "oneroster",
      externalId: "stu-1",
      syncedAt: AT,
    });
    expect(synced).toMatchObject({ source: "oneroster", externalId: "stu-1", syncedAt: AT });
    const e = svc.addEdge({ predicate: GUARDIAN, subject: "or-1", object: "m-9", source: "oneroster", externalId: "x", syncedAt: AT });
    expect(e).toMatchObject({ source: "oneroster", externalId: "x", syncedAt: AT });
  });

  it("findPersonByExternalId matches ONLY the owning source — a manual row can never be claimed by a sync", () => {
    svc.createPerson({ id: "manual-1", displayName: "Hand Made", kind: "family" });
    svc.createPerson({ id: "or-1", displayName: "From SIS", kind: "student", source: "oneroster", externalId: "stu-1" });
    expect(svc.findPersonByExternalId("oneroster", "stu-1")?.id).toBe("or-1");
    expect(svc.findPersonByExternalId("edfi", "stu-1")).toBeUndefined();
  });

  it("listActiveEdgesBySource returns only that source's ACTIVE edges (the reconcile set)", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "a", object: "m-1" }); // manual
    svc.addEdge({ predicate: GUARDIAN, subject: "b", object: "m-1", source: "oneroster" });
    svc.addEdge({ predicate: GUARDIAN, subject: "c", object: "m-1", source: "oneroster", endAt: "2026-01-01T00:00:00.000Z" }); // already ended
    expect(svc.listActiveEdgesBySource("oneroster", AT).map((e) => e.subject)).toEqual(["b"]);
  });

  it("endEdgeById ends EXACTLY one row — a same-triple manual edge keeps granting", () => {
    svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9" }); // manual grant
    const owned = svc.addEdge({ predicate: GUARDIAN, subject: "pat", object: "m-9", source: "oneroster" });
    expect(svc.endEdgeById(owned.id, AT)).toBe(true);
    expect(svc.endEdgeById(owned.id, AT)).toBe(false); // idempotent
    expect(svc.hasEdge(GUARDIAN, "pat", "m-9", "2026-06-02T00:00:00.000Z")).toBe(true); // the manual edge survives
    expect(svc.listActiveEdgesBySource("oneroster", "2026-06-02T00:00:00.000Z")).toHaveLength(0);
  });
});
