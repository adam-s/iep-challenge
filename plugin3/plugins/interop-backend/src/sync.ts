/**
 * The roster reconcile — ONE idempotent pass from a OneRoster user list to
 * directory people + edges, scoped to rows this source OWNS:
 *
 *   - a matter opts in via `identifiers.onerosterSourcedId` (the district link);
 *   - the linked student + their `agents` (guardians) are upserted as people
 *     with `source: "oneroster"` provenance, matched by (source, externalId) —
 *     MANUAL rows can never match and are never touched;
 *   - IS_STUDENT / GUARDIAN_OF edges are added only when NO active edge with
 *     the same triple exists (any source — sync never duplicates a grant);
 *   - active oneroster edges the payload no longer implies are SOFT-ENDED by
 *     row id (endEdgeById — a same-triple manual edge survives);
 *   - `status: "tobedeleted"` deactivates the synced person (people are
 *     referenced, never hard-deleted) and their edges fall out of the desired
 *     set, so reconciliation ends them.
 *
 * Re-running against the same payload is a no-op: every count in the report
 * reads zero (syncedAt re-stamps, deliberately uncounted — it means "last
 * confirmed", not "last changed"). SIS-says-related grants nothing by itself:
 * sync writes edges; the rights policies decide what an edge affords.
 *
 * Pure over the injected services — the router wraps a call in ONE transaction
 * and emits the audit rows (a staff-visible timeline event per changed matter).
 */
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import type { MatterService } from "@keystone/plugin-matter-backend";
import { DirectoryPredicate, type Person } from "@keystone/plugin-directory-common";
import {
  GUARDIAN_ROLES,
  ONEROSTER_STUDENT_KEY,
  SOURCE_ONEROSTER,
  type OneRosterUser,
  type SyncReport,
  type SyncSkip,
} from "@keystone/plugin-interop-common";

export interface SyncServices {
  readonly directory: DirectoryService;
  readonly matters: MatterService;
}

interface DesiredEdge {
  readonly predicate: string;
  readonly subject: string;
  readonly object: string;
  readonly externalId: string;
}

const edgeKey = (predicate: string, subject: string, object: string): string => `${predicate}|${subject}|${object}`;

const displayNameOf = (u: OneRosterUser): string => `${u.givenName} ${u.familyName}`;

export function syncRoster(services: SyncServices, users: readonly OneRosterUser[], now: string): SyncReport {
  const { directory, matters } = services;
  const byId = new Map(users.map((u) => [u.sourcedId, u]));
  const skipped: SyncSkip[] = [];
  const changedMatters = new Set<string>();
  let peopleCreated = 0;
  let peopleUpdated = 0;
  let peopleDeactivated = 0;

  /**
   * Upsert ONE source-owned person; returns the current record, or undefined
   * when the deterministic id is already held by a row this source does NOT
   * own (a manual `or-…` person) — skipped + reported rather than aborting the
   * whole district sync on one bad id. Manual rows never match the external-id
   * lookup, so a sync can never adopt or mutate one.
   *
   * `kind` is CREATE-ONLY by design: a later SIS role flip never rewrites a
   * person's persona kind (kind drives kindIn() rights globally — sync silently
   * flipping it would be scarier than a stale kind). The role guards at the
   * call sites are the safety net: a flipped user simply stops minting edges.
   */
  const upserted = new Set<string>(); // sourcedIds already processed this pass
  const upsertPerson = (u: OneRosterUser, kind: Person["kind"]): Person | undefined => {
    const wantActive = u.status === "active";
    const existing = directory.findPersonByExternalId(SOURCE_ONEROSTER, u.sourcedId);
    if (existing === undefined) {
      const id = `or-${u.sourcedId}`;
      const squatter = directory.getPerson(id);
      if (squatter !== undefined) {
        skipped.push({ sourcedId: u.sourcedId, reason: `id "${id}" is already held by a ${squatter.source} record` });
        return undefined;
      }
      const created = directory.createPerson({
        id,
        displayName: displayNameOf(u),
        kind,
        email: u.email ?? null,
        active: wantActive,
        source: SOURCE_ONEROSTER,
        externalId: u.sourcedId,
        syncedAt: now,
      });
      peopleCreated++;
      upserted.add(u.sourcedId);
      return created;
    }
    if (!upserted.has(u.sourcedId)) {
      upserted.add(u.sourcedId);
      const drifted =
        existing.displayName !== displayNameOf(u) || existing.email !== (u.email ?? null) || existing.active !== wantActive;
      if (drifted) {
        if (existing.active && !wantActive) peopleDeactivated++;
        else peopleUpdated++;
      }
      // syncedAt re-stamps every pass ("last confirmed") — deliberately uncounted.
      const next = directory.updatePerson(existing.id, {
        displayName: displayNameOf(u),
        email: u.email ?? null,
        active: wantActive,
        syncedAt: now,
      });
      return next ?? existing;
    }
    return existing;
  };

  // ── walk the linked matters and build the DESIRED edge set ────────────────
  const desired = new Map<string, DesiredEdge>();
  for (const matter of matters.listMatters()) {
    const link = matter.identifiers[ONEROSTER_STUDENT_KEY];
    if (typeof link !== "string" || link === "") continue;
    const student = byId.get(link);
    if (student === undefined) {
      // Vanished from the roster: their oneroster edges fall out of `desired`
      // and the reconcile below soft-ends them.
      skipped.push({ sourcedId: link, reason: "linked student not in the roster" });
      continue;
    }
    if (student.role !== "student") {
      skipped.push({ sourcedId: link, reason: `linked user has role "${student.role}", expected "student"` });
      continue;
    }
    const studentPerson = upsertPerson(student, "student");
    if (studentPerson === undefined) continue; // id collision — skipped + reported
    if (student.status !== "active") continue; // deactivated: no desired edges → reconcile ends them

    const isStudent: DesiredEdge = {
      predicate: DirectoryPredicate.IS_STUDENT,
      subject: studentPerson.id,
      object: matter.id,
      externalId: student.sourcedId,
    };
    desired.set(edgeKey(isStudent.predicate, isStudent.subject, isStudent.object), isStudent);

    for (const agentRef of student.agents) {
      const agent = byId.get(agentRef.sourcedId);
      if (agent === undefined) {
        skipped.push({ sourcedId: agentRef.sourcedId, reason: "agent not in the roster" });
        continue;
      }
      if (!GUARDIAN_ROLES.has(agent.role)) {
        skipped.push({ sourcedId: agent.sourcedId, reason: `agent has role "${agent.role}", not a guardian` });
        continue;
      }
      const guardianPerson = upsertPerson(agent, "family");
      if (guardianPerson === undefined) continue; // id collision — skipped + reported
      if (agent.status !== "active") continue; // deactivated guardian: no edge
      const guardianOf: DesiredEdge = {
        predicate: DirectoryPredicate.GUARDIAN_OF,
        subject: guardianPerson.id,
        object: matter.id,
        externalId: `${agent.sourcedId}->${student.sourcedId}`,
      };
      desired.set(edgeKey(guardianOf.predicate, guardianOf.subject, guardianOf.object), guardianOf);
    }
  }

  // ── reconcile: end OWNED edges the payload no longer implies… ─────────────
  let edgesEnded = 0;
  const current = directory.listActiveEdgesBySource(SOURCE_ONEROSTER, now);
  const currentKeys = new Set<string>();
  for (const edge of current) {
    const key = edgeKey(edge.predicate, edge.subject, edge.object);
    if (desired.has(key)) {
      currentKeys.add(key);
      continue;
    }
    if (directory.endEdgeById(edge.id, now)) {
      edgesEnded++;
      changedMatters.add(edge.object);
    }
  }

  // ── …then add the missing ones (never duplicating ANY active same-triple grant) ─
  let edgesAdded = 0;
  for (const [key, edge] of desired) {
    if (currentKeys.has(key)) continue;
    if (directory.hasEdge(edge.predicate, edge.subject, edge.object, now)) continue; // a manual grant already covers it
    directory.addEdge({
      predicate: edge.predicate,
      subject: edge.subject,
      object: edge.object,
      source: SOURCE_ONEROSTER,
      externalId: edge.externalId,
      syncedAt: now,
      startAt: now,
    });
    edgesAdded++;
    changedMatters.add(edge.object);
  }

  return {
    peopleCreated,
    peopleUpdated,
    peopleDeactivated,
    edgesAdded,
    edgesEnded,
    mattersChanged: [...changedMatters].sort(),
    skipped,
  };
}
