import "server-only";
import type { Database } from "@iep/data";
import { userQueries } from "@iep/data";
import type { Thread } from "@iep/data/schema";
import type { GraphEdge } from "@iep/domain/rights";

// resolveCounterparty — compute the "other person(s)" string for a
// thread row, viewed from one persona's perspective. Replaces the
// "Your team" placeholder both inboxes shipped with: the rendering
// surfaces don't know the rights graph, so they can't tell who the
// case manager IS on the parent_cm_1to1 thread, or which guardian a
// case-manager is talking to. The helper does that resolution in one
// place so the parent inbox + case-manager inbox + both detail surfaces
// stay in agreement.
//
// The contract takes the edges array prefetched by the caller (both
// inbox routes already call services.rights.loadActiveEdges once for
// visibility scope, so passing it through avoids a second graph load
// per render). Subject→object lookups are built into an internal map
// scoped to the call so callers don't pay a second walk per thread.
//
// Return shape:
//   displayName — the chrome-facing label ("Ms. Rivera", "Both parents",
//     "The plan team", "District", "The team")
//   subtitle   — optional muted line for the inbox row / header
//     (role count for plan_team, audience kinds for district, null
//     otherwise)

// ── Types ─────────────────────────────────────────────────────────────

export interface ResolveCounterpartyInput {
  thread: Thread;
  viewerPersonId: string;
  edges: ReadonlyArray<GraphEdge>;
}

export interface CounterpartyDisplay {
  displayName: string;
  subtitle: string | null;
}

// Narrow service dependency — only the directory lookup. Keeping the
// shape minimal mirrors the pattern in ./index.ts and means a test
// double doesn't need to fake the whole composed Services tree.
interface CounterpartyServices {
  directory: {
    listUsersById: typeof userQueries.listUsersById;
  };
}

// ── resolveCounterparty ───────────────────────────────────────────────

/**
 * For each thread, compute the "other person(s)" string from the
 * viewer's perspective. See header comment for the contract.
 */
export async function resolveCounterparty(
  db: Database,
  services: CounterpartyServices,
  input: ResolveCounterpartyInput,
): Promise<CounterpartyDisplay> {
  const { thread, viewerPersonId, edges } = input;

  switch (thread.threadKind) {
    case "parent_cm_1to1":
      return resolveParentCm1to1(db, services, thread, viewerPersonId, edges);
    case "plan_team":
      return resolvePlanTeam(thread, edges);
    case "district_announcement":
      return resolveDistrictAnnouncement(thread);
    default:
      return { displayName: "The team", subtitle: null };
  }
}

// ── parent_cm_1to1 ────────────────────────────────────────────────────

async function resolveParentCm1to1(
  db: Database,
  services: CounterpartyServices,
  thread: Thread,
  viewerPersonId: string,
  edges: ReadonlyArray<GraphEdge>,
): Promise<CounterpartyDisplay> {
  // No student → no audience to resolve. Phase 2's parent_cm_1to1
  // always has a studentId, but the column is nullable on the schema
  // and the helper stays defensive.
  if (!thread.studentId) {
    return { displayName: "The team", subtitle: null };
  }

  const guardianIds = personIdsByPredicateOnStudent(
    edges,
    "GUARDIAN_OF",
    thread.studentId,
  );
  const caseManagerIds = personIdsByPredicateOnStudent(
    edges,
    "CASE_MANAGES",
    thread.studentId,
  );

  const viewerIsGuardian = guardianIds.has(viewerPersonId);
  const viewerIsCaseManager = caseManagerIds.has(viewerPersonId);

  // Viewer = guardian → counterparty is the case manager(s).
  if (viewerIsGuardian) {
    const cmList = Array.from(caseManagerIds);
    if (cmList.length === 0) {
      return { displayName: "Your case manager", subtitle: null };
    }
    const users = await services.directory.listUsersById(db, cmList);
    if (users.length === 0) {
      return { displayName: "Your case manager", subtitle: null };
    }
    if (users.length === 1) {
      return { displayName: displayName(users[0]!), subtitle: "Case manager" };
    }
    // More than one CM on the student — rare in Phase 2 but possible
    // during a handoff; list them comma-joined.
    return {
      displayName: users.map(displayName).join(", "),
      subtitle: "Case managers",
    };
  }

  // Viewer = case manager → counterparty is the guardian(s).
  if (viewerIsCaseManager) {
    const guardianList = Array.from(guardianIds);
    if (guardianList.length === 0) {
      return { displayName: "The family", subtitle: null };
    }
    if (guardianList.length > 1) {
      return { displayName: "Both parents", subtitle: "Guardians" };
    }
    const users = await services.directory.listUsersById(db, guardianList);
    if (users.length === 0) {
      return { displayName: "The family", subtitle: null };
    }
    return { displayName: displayName(users[0]!), subtitle: "Guardian" };
  }

  // Viewer is neither guardian nor case manager — defensive default.
  // The audience-projection scan upstream should have refused the read
  // in this case; if we got here it's a bootstrap row or auditor view.
  return { displayName: "The team", subtitle: null };
}

// ── plan_team ─────────────────────────────────────────────────────────

function resolvePlanTeam(
  thread: Thread,
  edges: ReadonlyArray<GraphEdge>,
): CounterpartyDisplay {
  // Phase 3+ kind — we ship the case so the surfaces don't fall back
  // to "The team" once plan_team threads materialize. Subtitle is a
  // role count so the row hints at scope without naming every member.
  if (!thread.studentId) {
    return { displayName: "The plan team", subtitle: null };
  }

  let guardianCount = 0;
  let caseManagerCount = 0;
  let teacherCount = 0;
  let providerCount = 0;
  for (const edge of edges) {
    if (
      edge.subjectKind !== "person" ||
      edge.objectKind !== "student" ||
      edge.objectId !== thread.studentId
    ) {
      continue;
    }
    if (edge.predicate === "GUARDIAN_OF") guardianCount += 1;
    else if (edge.predicate === "CASE_MANAGES") caseManagerCount += 1;
    else if (edge.predicate === "TEACHES") teacherCount += 1;
    else if (edge.predicate === "PROVIDES_SERVICE_TO") providerCount += 1;
  }

  const parts: string[] = [];
  if (guardianCount > 0) {
    parts.push(`${guardianCount} ${guardianCount === 1 ? "guardian" : "guardians"}`);
  }
  if (caseManagerCount > 0) {
    parts.push(
      `${caseManagerCount} case ${caseManagerCount === 1 ? "manager" : "managers"}`,
    );
  }
  if (teacherCount > 0) {
    parts.push(`${teacherCount} ${teacherCount === 1 ? "teacher" : "teachers"}`);
  }
  if (providerCount > 0) {
    parts.push(
      `${providerCount} ${providerCount === 1 ? "service provider" : "service providers"}`,
    );
  }

  return {
    displayName: "The plan team",
    subtitle: parts.length > 0 ? parts.join(" · ") : null,
  };
}

// ── district_announcement ─────────────────────────────────────────────

function resolveDistrictAnnouncement(thread: Thread): CounterpartyDisplay {
  // The audience-kinds list lives inside the thread's audienceSelector
  // JSON. We read it defensively because the column is typed
  // Record<string, unknown> at the SQL layer.
  const selector = thread.audienceSelector;
  const audienceKinds = readAudienceKindsFromSelector(selector);
  if (audienceKinds.length === 0) {
    return { displayName: "District", subtitle: null };
  }
  return {
    displayName: "District",
    subtitle: audienceKinds.map(prettyPersonaKind).join(" · "),
  };
}

// ── Internal helpers ──────────────────────────────────────────────────

/**
 * Build a Set of person-subjectIds whose edge with the given predicate
 * lands on the given student. One walk over edges per call; the caller
 * decides whether to amortize by reusing the same edges array across
 * multiple thread resolutions (the inbox routes already do).
 */
function personIdsByPredicateOnStudent(
  edges: ReadonlyArray<GraphEdge>,
  predicate: GraphEdge["predicate"],
  studentId: string,
): Set<string> {
  const out = new Set<string>();
  for (const edge of edges) {
    if (
      edge.subjectKind === "person" &&
      edge.objectKind === "student" &&
      edge.objectId === studentId &&
      edge.predicate === predicate
    ) {
      out.add(edge.subjectId);
    }
  }
  return out;
}

function displayName(user: { givenName: string; familyName: string }): string {
  return `${user.givenName} ${user.familyName}`.trim();
}

function readAudienceKindsFromSelector(
  selector: Record<string, unknown> | null | undefined,
): string[] {
  if (!selector || typeof selector !== "object") return [];
  const raw = (selector as { audienceKinds?: unknown }).audienceKinds;
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string => typeof v === "string");
}

function prettyPersonaKind(kind: string): string {
  switch (kind) {
    case "guardian":
      return "Families";
    case "case_manager":
      return "Case managers";
    case "teacher":
      return "Teachers";
    case "specialist":
      return "Specialists";
    case "administrator":
      return "Administrators";
    case "auditor":
      return "Auditors";
    default:
      // Defensive — unknown kind names get a Title-cased fallback so
      // the surface never blanks even if a new persona ships before
      // this switch is updated.
      return kind.charAt(0).toUpperCase() + kind.slice(1).replace(/_/g, " ");
  }
}
