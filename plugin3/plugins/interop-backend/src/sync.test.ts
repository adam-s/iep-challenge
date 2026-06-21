/**
 * The roster reconcile, unit-tested over REAL directory + matter services
 * (in-memory sqlite — the same query paths production runs). The invariants:
 * idempotency (same payload twice → all-zero report), manual rows untouched,
 * no duplicate grants, soft-end on disappearance, deactivate-never-delete.
 */
import { describe, it, expect, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { createDirectoryService, ensureDirectoryTables, type DirectoryService } from "@keystone/plugin-directory-backend";
import { createMatterService, ensureMatterTables, type MatterService } from "@keystone/plugin-matter-backend";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import type { OneRosterUser } from "@keystone/plugin-interop-common";
import { syncRoster } from "./sync.js";

const T1 = "2026-06-10T10:00:00.000Z";
const T2 = "2026-06-11T10:00:00.000Z";
/** Strictly after T2 — assertions pass it explicitly (the real clock may sit before these fixtures). */
const AFTER = "2026-06-12T00:00:00.000Z";

const STUDENT: OneRosterUser = {
  sourcedId: "stu-1",
  status: "active",
  role: "student",
  givenName: "Quinn",
  familyName: "Rivera",
  email: "quinn@school.k12",
  agents: [{ sourcedId: "par-1" }],
};
const GUARDIAN: OneRosterUser = {
  sourcedId: "par-1",
  status: "active",
  role: "parent",
  givenName: "Pat",
  familyName: "Nguyen",
  email: "pat@home.net",
  agents: [],
};

let directory: DirectoryService;
let matters: MatterService;
beforeEach(() => {
  const db = drizzle(new Database(":memory:"));
  ensureDirectoryTables(db);
  ensureMatterTables(db);
  directory = createDirectoryService(db);
  matters = createMatterService(db);
  matters.createMatter({ id: "m-1", type: "iep", title: "Quinn Rivera", identifiers: { onerosterSourcedId: "stu-1" } });
});

const run = (users: readonly OneRosterUser[], now = T1) => syncRoster({ directory, matters }, users, now);

describe("syncRoster", () => {
  it("first pass: creates the student + guardian with provenance, links both edges, reports the matter", () => {
    const r = run([STUDENT, GUARDIAN]);
    expect(r).toMatchObject({ peopleCreated: 2, peopleUpdated: 0, edgesAdded: 2, edgesEnded: 0, mattersChanged: ["m-1"], skipped: [] });
    const student = directory.findPersonByExternalId("oneroster", "stu-1");
    expect(student).toMatchObject({ id: "or-stu-1", kind: "student", source: "oneroster", externalId: "stu-1", syncedAt: T1 });
    const guardian = directory.findPersonByExternalId("oneroster", "par-1");
    expect(guardian).toMatchObject({ id: "or-par-1", kind: "family", displayName: "Pat Nguyen" });
    // The edges exist, owned by the source — and they GRANT via the normal rights path.
    expect(directory.hasEdge(DirectoryPredicate.IS_STUDENT, "or-stu-1", "m-1", AFTER)).toBe(true);
    expect(directory.hasEdge(DirectoryPredicate.GUARDIAN_OF, "or-par-1", "m-1", AFTER)).toBe(true);
    expect(directory.listActiveEdgesBySource("oneroster", AFTER).every((e) => e.syncedAt === T1)).toBe(true);
    expect(directory.listActiveEdgesBySource("oneroster", AFTER)).toHaveLength(2);
  });

  it("IDEMPOTENT: the same payload twice → an all-zero report, no duplicate rows", () => {
    run([STUDENT, GUARDIAN]);
    const r2 = run([STUDENT, GUARDIAN], T2);
    expect(r2).toMatchObject({ peopleCreated: 0, peopleUpdated: 0, peopleDeactivated: 0, edgesAdded: 0, edgesEnded: 0, mattersChanged: [] });
    expect(directory.listActiveEdgesBySource("oneroster", AFTER)).toHaveLength(2);
    // syncedAt re-stamps ("last confirmed") without counting as a change.
    expect(directory.findPersonByExternalId("oneroster", "stu-1")?.syncedAt).toBe(T2);
  });

  it("drift heals: a changed name/email updates the SYNCED person (counted once)", () => {
    run([STUDENT, GUARDIAN]);
    const renamed = { ...GUARDIAN, familyName: "Nguyen-Lopez", email: "pat.new@home.net" };
    const r = run([STUDENT, renamed], T2);
    expect(r).toMatchObject({ peopleCreated: 0, peopleUpdated: 1, edgesAdded: 0, edgesEnded: 0 });
    expect(directory.findPersonByExternalId("oneroster", "par-1")).toMatchObject({
      displayName: "Pat Nguyen-Lopez",
      email: "pat.new@home.net",
    });
  });

  it("MANUAL rows are never touched: a same-triple manual grant is not duplicated and survives reconciliation", () => {
    // A staff member granted the (future) synced guardian access by hand.
    directory.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "or-par-1", object: "m-1" }); // manual
    const r1 = run([STUDENT, GUARDIAN]);
    expect(r1.edgesAdded).toBe(1); // IS_STUDENT only — the manual grant already covers GUARDIAN_OF
    // The guardian later vanishes from the roster: sync ends ITS rows only.
    const r2 = run([{ ...STUDENT, agents: [] }, GUARDIAN], T2);
    expect(r2.edgesEnded).toBe(0); // sync never owned that edge
    expect(directory.hasEdge(DirectoryPredicate.GUARDIAN_OF, "or-par-1", "m-1", AFTER)).toBe(true); // manual grant intact
    expect(directory.listActiveEdgesBySource("oneroster", AFTER).map((e) => e.predicate)).toEqual([DirectoryPredicate.IS_STUDENT]);
  });

  it("a guardian dropped from agents → the SYNCED edge is soft-ended (access revoked, history intact)", () => {
    run([STUDENT, GUARDIAN]);
    const r = run([{ ...STUDENT, agents: [] }, GUARDIAN], T2);
    expect(r).toMatchObject({ edgesEnded: 1, mattersChanged: ["m-1"] });
    expect(directory.hasEdge(DirectoryPredicate.GUARDIAN_OF, "or-par-1", "m-1", AFTER)).toBe(false);
    // Soft-ended, not deleted: the row exists with endAt stamped (still active before T2).
    expect(directory.hasEdge(DirectoryPredicate.GUARDIAN_OF, "or-par-1", "m-1", "2026-06-10T12:00:00.000Z")).toBe(true);
    // The person record survives (referenced, never hard-deleted).
    expect(directory.findPersonByExternalId("oneroster", "par-1")?.active).toBe(true);
  });

  it("status tobedeleted → the synced person is DEACTIVATED and their edges fall out", () => {
    run([STUDENT, GUARDIAN]);
    const r = run([{ ...STUDENT, status: "tobedeleted" }, GUARDIAN], T2);
    expect(r).toMatchObject({ peopleDeactivated: 1, edgesEnded: 2 }); // IS_STUDENT + the guardian edge (no active student → no desired edges)
    expect(directory.findPersonByExternalId("oneroster", "stu-1")?.active).toBe(false);
    expect(directory.listActiveEdgesBySource("oneroster", AFTER)).toHaveLength(0);
  });

  it("a student who VANISHES from the roster is reported and their synced edges end", () => {
    run([STUDENT, GUARDIAN]);
    const r = run([GUARDIAN], T2); // stu-1 gone entirely
    expect(r.skipped).toEqual([{ sourcedId: "stu-1", reason: "linked student not in the roster" }]);
    expect(r.edgesEnded).toBe(2);
  });

  it("skips loudly: non-student link, missing agent, non-guardian agent", () => {
    matters.createMatter({ id: "m-2", type: "iep", title: "X", identifiers: { onerosterSourcedId: "tch-9" } });
    const teacher: OneRosterUser = { sourcedId: "tch-9", status: "active", role: "teacher", givenName: "Sam", familyName: "Lee", email: null, agents: [] };
    const withBadAgents: OneRosterUser = { ...STUDENT, agents: [{ sourcedId: "ghost" }, { sourcedId: "tch-9" }] };
    const r = run([withBadAgents, teacher]);
    expect(r.skipped).toEqual(
      expect.arrayContaining([
        { sourcedId: "tch-9", reason: 'linked user has role "teacher", expected "student"' },
        { sourcedId: "ghost", reason: "agent not in the roster" },
        { sourcedId: "tch-9", reason: 'agent has role "teacher", not a guardian' },
      ]),
    );
    // The student themself still synced.
    expect(directory.hasEdge(DirectoryPredicate.IS_STUDENT, "or-stu-1", "m-1", AFTER)).toBe(true);
  });

  it("an ID SQUATTER (manual person already holding `or-<sourcedId>`) skips that user — never aborts the sync", () => {
    // A manual record happens to hold the deterministic synced id.
    directory.createPerson({ id: "or-par-1", displayName: "Hand Made", kind: "family" });
    const r = run([STUDENT, GUARDIAN]);
    // The student still syncs fully; the colliding guardian is skipped + reported.
    expect(r.peopleCreated).toBe(1);
    expect(r.skipped).toEqual([{ sourcedId: "par-1", reason: 'id "or-par-1" is already held by a manual record' }]);
    expect(directory.hasEdge(DirectoryPredicate.IS_STUDENT, "or-stu-1", "m-1", AFTER)).toBe(true);
    // The manual squatter is untouched (still manual, still theirs).
    expect(directory.getPerson("or-par-1")).toMatchObject({ displayName: "Hand Made", source: "manual" });
    // No guardian edge minted for the skipped user.
    expect(directory.listActiveEdgesBySource("oneroster", AFTER).map((e) => e.predicate)).toEqual([DirectoryPredicate.IS_STUDENT]);
  });

  it("KIND is create-only: an SIS role flip never rewrites a person's persona kind, and stops minting edges", () => {
    run([STUDENT, GUARDIAN]);
    // The SIS now claims the student user is a teacher (role flip).
    const flipped = { ...STUDENT, role: "teacher" };
    const r = run([flipped, GUARDIAN], T2);
    expect(r.skipped).toEqual([{ sourcedId: "stu-1", reason: 'linked user has role "teacher", expected "student"' }]);
    // The person keeps their original kind (kind drives kindIn() rights — sync
    // must never silently flip it)…
    expect(directory.findPersonByExternalId("oneroster", "stu-1")?.kind).toBe("student");
    // …and the role guard is the safety net: the flipped link mints no edges
    // (the prior ones fall out of the desired set and end).
    expect(r.edgesEnded).toBe(2);
  });

  it("an unlinked matter is ignored entirely", () => {
    matters.createMatter({ id: "m-3", type: "iep", title: "No link" });
    const r = run([STUDENT, GUARDIAN]);
    expect(r.mattersChanged).toEqual(["m-1"]);
  });
});

describe("OneRosterUser validation (the seam)", () => {
  it("rejects a sourcedId containing '|' (the edge-key delimiter) at the zod boundary", async () => {
    const { OneRosterUser } = await import("@keystone/plugin-interop-common");
    expect(OneRosterUser.safeParse({ ...STUDENT, sourcedId: "a|b" }).success).toBe(false);
    expect(OneRosterUser.safeParse({ ...STUDENT, sourcedId: "guid-1234-ok" }).success).toBe(true);
  });
});
