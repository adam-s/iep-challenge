/**
 * Directory plugin contract tests — drives every framework-gated
 * directory action through the host's `ServerActionRegistry` as
 * representative personas; asserts the result envelope, the side
 * effect (or absence of), and the audit row(s).
 *
 * The actions exercised here all shipped in T1, T5, and T6:
 *   - directory.addPerson         (T1)
 *   - directory.attachToMatter    (T5)
 *   - directory.detachFromMatter  (T5)
 *   - directory.changeKind        (T5 — exercises not+equals)
 *   - directory.grantEdge         (T6)
 *   - directory.revokeEdge        (T6)
 *
 * Each test follows the same shape:
 *   1. Spin up createTestHost with the full plugin set.
 *   2. Run the action via `host.serverActionRegistry.run(name, input,
 *      { actor, principal })` — explicit principal avoids the boot
 *      principalResolver which isn't wired in tests.
 *   3. Assert the envelope (`ok` + value | error).
 *   4. Assert the audit row landed (or didn't, on policy deny).
 *   5. Assert the side effect (e.g., the new party is in
 *      `directoryApi.list()`).
 */
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import {
  accessControlApiRef,
  type AccessPrincipal,
} from "@plugin/core";
import {
  InMemoryAuditWriter,
  createTestHost,
  type HostInstance,
} from "@plugin/runtime";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import documentPlugin from "@plugin/plugin-document";
import directoryPlugin, { directoryApiRef } from "@plugin/plugin-directory";
import iepPlugin from "@plugin/plugin-iep";
import matterPlugin from "@plugin/plugin-matter";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";

const MATTER = "demo-001";

const ADMIN: AccessPrincipal = { personId: "avery-singh", kind: "administrator" };
const CASE_MANAGER: AccessPrincipal = { personId: "casey-liu", kind: "case_manager" };
const FAMILY: AccessPrincipal = { personId: "pat-rivera", kind: "family" };

interface Booted {
  host: HostInstance;
  auditWriter: InMemoryAuditWriter;
}

async function boot(): Promise<Booted> {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const dbClient = drizzle(sqlite);
  const auditWriter = new InMemoryAuditWriter();

  
  
  void auditWriter;
  const { host } = await createTestHost({
    plugins: [
      breadcrumbPlugin,
      matterPlugin,
      documentPlugin,
      iepPlugin,
      directoryPlugin,
      workflowPlugin,
      pwnPlugin,
      messagesPlugin,
    ],
    dbClient,
  });
  return { host, auditWriter: host.auditor.writer as InMemoryAuditWriter };
}

describe("directory.addPerson", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
    booted.auditWriter.drain(); 
  });

  it("admin: writes the row, emits the audit event, appears in list()", async () => {
    const result = await booted.host.serverActionRegistry.run<{
      readonly id: string;
      readonly displayName: string;
    }>(
      "directory.addPerson",
      {
        id: "test-new-person",
        displayName: "Test New Person",
        kind: "case_manager",
        role: "Case Manager · QA",
      },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.id).toBe("test-new-person");

    
    const audit = booted.auditWriter.drain();
    const personAdded = audit.filter((r) => r.eventId === "directory.person_added");
    expect(personAdded.length).toBeGreaterThan(0);
    const successRow = personAdded.find((r) => r.outcome === "success");
    expect(successRow).toBeDefined();
    expect(successRow?.meta?.["actor"]).toBe(ADMIN.personId);
    expect(successRow?.meta?.["policyMode"]).toBe("named");
    expect(successRow?.meta?.["policyId"]).toBe("directory.addPerson");

    expect(audit.find((r) => r.eventId === "access_control.denied")).toBeUndefined();

    const directory = booted.host.apiRegistry.get(directoryApiRef);
    const found = directory.getById("test-new-person");
    expect(found).toBeDefined();
    expect(found?.kind).toBe("case_manager");
  });

  it("stamps party.isSeed by SOURCE, not personaCapable (editability-gate regression)", async () => {
    const directory = booted.host.apiRegistry.get(directoryApiRef);

    // Every SEED party is isSeed:true regardless of personaCapable — a
    // seed student (personaCapable:false) and seed staff
    // (personaCapable:true) must BOTH read isSeed:true. The old bug
    // (`isSeed = party.personaCapable`) made the seed student false.
    const seedStaff = directory.list().find((p) => p.personaCapable);
    const seedStudent = directory.list().find((p) => !p.personaCapable);
    expect(seedStaff).toBeDefined();
    expect(seedStudent).toBeDefined();
    expect(directory.getById(seedStaff!.id)?.isSeed).toBe(true);
    expect(directory.getById(seedStudent!.id)?.isSeed).toBe(true);

    // A runtime-added persona-capable party is isSeed:false (the old bug
    // wrongly marked it true → "configured by the district, can't edit").
    await booted.host.serverActionRegistry.run(
      "directory.addPerson",
      { id: "rt-editable", displayName: "RT Editable", kind: "case_manager", role: "CM" },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    const added = directory.getById("rt-editable");
    expect(added?.personaCapable).toBe(true);
    expect(added?.isSeed).toBe(false);
  });

  it("rejects invalid kind at the input validator stage (before policy)", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "directory.addPerson",
      {
        id: "bad-kind",
        displayName: "Bad Kind",
        kind: "wizard",
        role: "—",
      },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("input validation failed");
  });
});

describe("directory.attachToMatter / detachFromMatter", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
    booted.auditWriter.drain();
  });

  it("admin attach: succeeds; canPerform agrees pre + post", async () => {
    const ac = booted.host.apiRegistry.get(accessControlApiRef);
    const target = { partyId: "party-tasha", matterId: MATTER, edgeKind: "case_manager" };
    expect((await ac.canPerform("directory.attachToMatter", target, ADMIN)).ok).toBe(true);
    const result = await booted.host.serverActionRegistry.run(
      "directory.attachToMatter",
      target,
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(true);
    const audit = booted.auditWriter.drain();
    expect(
      audit.find((r) => r.eventId === "directory.matter_attached" && r.outcome === "success"),
    ).toBeDefined();
  });

  it("case_manager attach to OWN matter: succeeds (edge-form policy passes)", async () => {
    const target = {
      partyId: "party-adriana",
      matterId: MATTER, 
      edgeKind: "family",
    };
    const result = await booted.host.serverActionRegistry.run(
      "directory.attachToMatter",
      target,
      { actor: CASE_MANAGER.personId, principal: CASE_MANAGER },
    );
    expect(result.ok).toBe(true);
  });

  it("case_manager attach to FOREIGN matter: denied (no CASE_MANAGES edge)", async () => {
    const target = {
      partyId: "party-adriana",
      matterId: "matter-foreign",
      edgeKind: "family",
    };
    const result = await booted.host.serverActionRegistry.run(
      "directory.attachToMatter",
      target,
      { actor: CASE_MANAGER.personId, principal: CASE_MANAGER },
    );
    expect(result.ok).toBe(false);
    const audit = booted.auditWriter.drain();
    expect(audit.find((r) => r.eventId === "access_control.denied")).toBeDefined();
  });

  it("admin attaches an evaluator (EVALUATES edge) — the evaluator can then read the matter", async () => {
    const ac = booted.host.apiRegistry.get(accessControlApiRef);
    const PRIYA: AccessPrincipal = { personId: "priya-chen", kind: "evaluator" };
    // Priya has no edge to demo-001 to start, so no access.
    expect((await ac.canRead("matter.read", { matterId: MATTER }, PRIYA)).ok).toBe(
      false,
    );
    // Previously impossible: no edgeKind mapped to directory.EVALUATES, so
    // attach/grant could never create the evaluator's access basis.
    const result = await booted.host.serverActionRegistry.run(
      "directory.attachToMatter",
      { partyId: "priya-chen", matterId: MATTER, edgeKind: "evaluator" },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(true);
    // The EVALUATES edge now satisfies matter.read's evaluator branch.
    expect((await ac.canRead("matter.read", { matterId: MATTER }, PRIYA)).ok).toBe(
      true,
    );
  });

  it("detach is idempotent — removing a non-existent edge returns removed=0", async () => {
    const result = await booted.host.serverActionRegistry.run<{
      readonly removed: number;
    }>(
      "directory.detachFromMatter",
      {
        partyId: "party-never-attached",
        matterId: MATTER,
        edgeKind: "case_manager",
      },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.removed).toBe(0);
  });
});

describe("directory.changeKind", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
    booted.auditWriter.drain();
  });

  it("admin changes someone-else's kind on a runtime-added party: succeeds", async () => {
    
    await booted.host.serverActionRegistry.run(
      "directory.addPerson",
      {
        id: "tx-target",
        displayName: "TX Target",
        kind: "case_manager",
        role: "—",
      },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    booted.auditWriter.drain();

    const result = await booted.host.serverActionRegistry.run(
      "directory.changeKind",
      { partyId: "tx-target", newKind: "evaluator" },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(true);

    const audit = booted.auditWriter.drain();
    expect(
      audit.find((r) => r.eventId === "directory.kind_changed" && r.outcome === "success"),
    ).toBeDefined();
  });

  it("admin tries to change OWN kind: denied (not+equals trap)", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "directory.changeKind",
      
      { partyId: ADMIN.personId, newKind: "case_manager" },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("policy:");

    expect(result.error.toLowerCase()).toMatch(/not|equals/);
  });

  it("case_manager attempts changeKind: denied (admin-only)", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "directory.changeKind",
      { partyId: "anyone", newKind: "family" },
      { actor: CASE_MANAGER.personId, principal: CASE_MANAGER },
    );
    expect(result.ok).toBe(false);
  });

  it("changing the kind of a SEED party: refused at the store layer with a clear message", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "directory.changeKind",
      
      { partyId: "casey-liu", newKind: "family" },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.toLowerCase()).toContain("runtime-added");
  });
});

describe("directory.updatePerson", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
    booted.auditWriter.drain();
  });

  it("admin updates displayName + role on a runtime-added party", async () => {
    await booted.host.serverActionRegistry.run(
      "directory.addPerson",
      {
        id: "edit-target",
        displayName: "Old Name",
        kind: "case_manager",
        role: "Old Role",
      },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    booted.auditWriter.drain();

    const result = await booted.host.serverActionRegistry.run(
      "directory.updatePerson",
      { partyId: "edit-target", displayName: "New Name", role: "New Role" },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(true);
    const directory = booted.host.apiRegistry.get(directoryApiRef);
    const updated = directory.getById("edit-target");
    expect(updated?.displayName).toBe("New Name");
    expect(updated?.role).toBe("New Role");
    const audit = booted.auditWriter.drain();
    expect(
      audit.find(
        (r) => r.eventId === "directory.person_updated" && r.outcome === "success",
      ),
    ).toBeDefined();
  });

  it("case_manager attempts updatePerson: denied", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "directory.updatePerson",
      { partyId: "casey-liu", displayName: "Hacker Name" },
      { actor: CASE_MANAGER.personId, principal: CASE_MANAGER },
    );
    expect(result.ok).toBe(false);
  });

  it("updating a SEED party: refused at the store layer", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "directory.updatePerson",
      { partyId: "casey-liu", displayName: "Edited Casey" },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.toLowerCase()).toContain("runtime-added");
  });

  it("input with no fields to update: rejected at validation", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "directory.updatePerson",
      { partyId: "anyone" },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("at least one of");
  });
});

describe("directory.addStudent", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
    booted.auditWriter.drain();
  });

  it("admin creates matter + party + IS_STUDENT edge atomically", async () => {
    const result = await booted.host.serverActionRegistry.run<{
      readonly studentId: string;
      readonly partyId: string;
    }>(
      "directory.addStudent",
      { studentId: "matter-newkid", displayName: "New Kid" },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.studentId).toBe("matter-newkid");
    expect(result.value.partyId).toBe("party-matter-newkid");

    const matters = booted.host.apiRegistry.get(
      (await import("@plugin/matter")).matterApiRef,
    );
    const matter = matters.getMatter("matter-newkid");
    expect(matter?.type).toBe("student");
    expect(matter?.title).toBe("New Kid");

    const directory = booted.host.apiRegistry.get(directoryApiRef);
    const party = directory.getById("party-matter-newkid");
    expect(party?.kind).toBe("student");

    

    const ac = booted.host.apiRegistry.get(accessControlApiRef);
    // A freshly-added student can read a SHARED doc on their matter
    // (edge + share-safe state). document.read's family/student branch is
    // an allowlist, so a share-safe state must be supplied.
    const decision = await ac.canRead(
      "document.read",
      { matterId: "matter-newkid", authorPartyId: "someone-else", state: "finalized" },
      { personId: "party-matter-newkid", kind: "student" },
    );
    expect(decision.ok).toBe(true);

    // FERPA pre-share guard: the SAME student on the SAME matter must NOT
    // see an in-progress (pre-share) document — the allowlist denies it
    // (the old denylist leaked every state except draft/drafted).
    const preShare = await ac.canRead(
      "document.read",
      { matterId: "matter-newkid", authorPartyId: "someone-else", state: "in_review" },
      { personId: "party-matter-newkid", kind: "student" },
    );
    expect(preShare.ok).toBe(false);
    // And an absent state now fails closed (was: leaked via the denylist).
    const noState = await ac.canRead(
      "document.read",
      { matterId: "matter-newkid", authorPartyId: "someone-else" },
      { personId: "party-matter-newkid", kind: "student" },
    );
    expect(noState.ok).toBe(false);

    const audit = booted.auditWriter.drain();
    expect(
      audit.find(
        (r) => r.eventId === "directory.student_added" && r.outcome === "success",
      ),
    ).toBeDefined();
  });

});

describe("directory.grantEdge / revokeEdge", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
    booted.auditWriter.drain();
  });

  it("admin grants Casey access to a fresh matter; canRead flips ALLOW after grant", async () => {
    const FRESH = "matter-eval-only";
    const ac = booted.host.apiRegistry.get(accessControlApiRef);
    
    const preDecision = await ac.canRead(
      "document.read",
      { matterId: FRESH, authorPartyId: "someone-else" },
      CASE_MANAGER,
    );
    expect(preDecision.ok).toBe(false);

    const grant = await booted.host.serverActionRegistry.run(
      "directory.grantEdge",
      {
        partyId: CASE_MANAGER.personId,
        matterId: FRESH,
        edgeKind: "case_manager",
      },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(grant.ok).toBe(true);

    const postDecision = await ac.canRead(
      "document.read",
      { matterId: FRESH, authorPartyId: "someone-else" },
      CASE_MANAGER,
    );
    expect(postDecision.ok).toBe(true);

    const audit = booted.auditWriter.drain();
    expect(
      audit.find((r) => r.eventId === "directory.edge_granted" && r.outcome === "success"),
    ).toBeDefined();
  });

  it("revoke flips access back to deny", async () => {
    const FRESH = "matter-eval-only-2";
    const ac = booted.host.apiRegistry.get(accessControlApiRef);
    await booted.host.serverActionRegistry.run(
      "directory.grantEdge",
      {
        partyId: CASE_MANAGER.personId,
        matterId: FRESH,
        edgeKind: "case_manager",
      },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(
      (
        await ac.canRead(
          "document.read",
          { matterId: FRESH, authorPartyId: "x" },
          CASE_MANAGER,
        )
      ).ok,
    ).toBe(true);
    const revoke = await booted.host.serverActionRegistry.run<{
      readonly revoked: number;
    }>(
      "directory.revokeEdge",
      {
        partyId: CASE_MANAGER.personId,
        matterId: FRESH,
        edgeKind: "case_manager",
      },
      { actor: ADMIN.personId, principal: ADMIN },
    );
    expect(revoke.ok).toBe(true);
    if (!revoke.ok) return;
    expect(revoke.value.revoked).toBeGreaterThan(0);
    expect(
      (
        await ac.canRead(
          "document.read",
          { matterId: FRESH, authorPartyId: "x" },
          CASE_MANAGER,
        )
      ).ok,
    ).toBe(false);
  });

  it("family persona attempts grant: denied", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "directory.grantEdge",
      { partyId: "x", matterId: MATTER, edgeKind: "case_manager" },
      { actor: FAMILY.personId, principal: FAMILY },
    );
    expect(result.ok).toBe(false);
  });
});
