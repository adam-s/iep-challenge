/**
 * assembleCaseload — the aggregator core. Two phases:
 *
 *   1. SPINE — resolve which matters belong in this principal's caseload,
 *      faithful to `matterAccessExpr` (matter-common): administrator/auditor see
 *      every matter; everyone else sees only matters they have an ACTIVE directory
 *      edge to. Every candidate is then re-checked through `matterReadPolicy` with
 *      the principal's edges — fail-closed (an edge that doesn't resolve → deny),
 *      so the policy, not the edge-walk, is authoritative.
 *
 *   2. ENRICH — hand the resolved matterIds to every registered contributor in
 *      ONE batch call each, and attach the returned cells to the matching rows.
 *      The aggregator knows nothing about what a contributor computes.
 *
 * Reads are batched (one edge load, one matter load per id, one call per
 * contributor) — no per-row fan-out.
 */
import type { AccessControlService, Edge, Principal } from "@keystone/backend-plugin-api";
import type { MatterService } from "@keystone/plugin-matter-backend";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import { matterReadPolicy, type Matter } from "@keystone/plugin-matter-common";
import type { CaseloadCell, CaseloadContributor, CaseloadRow } from "@keystone/plugin-caseload-common";

export interface AssembleCaseloadDeps {
  readonly matter: MatterService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly contributors: readonly CaseloadContributor[];
  /** Optional sink for a contributor that throws — enrichment is best-effort, never fatal. */
  readonly onContributorError?: (key: string, err: unknown) => void;
}

/** Persona kinds that read every matter without an edge (matter-common's bypass). */
const ALL_ACCESS_KINDS: ReadonlySet<string> = new Set(["administrator", "auditor"]);

export function assembleCaseload(deps: AssembleCaseloadDeps, principal: Principal): CaseloadRow[] {
  // ── 1. spine ──────────────────────────────────────────────────────────────
  // Load the principal's ACTIVE edges once; they drive both the candidate set
  // and the access decision (so the policy sees the same edges we walked).
  const edges: ReadonlyArray<Edge> = deps.directory.edgesForSubject(principal.id);

  const candidates: Matter[] = ALL_ACCESS_KINDS.has(principal.kind)
    ? [...deps.matter.listMatters()]
    : [...deps.matter.getMatters(uniqueMatterIds(edges))];

  const allowed = candidates
    .filter((m) => deps.accessControl.canPerform(matterReadPolicy, { matterId: m.id }, principal, edges).allowed)
    // Stable display order: by name, then id so same-named students never reorder.
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));

  const matterIds = allowed.map((m) => m.id);

  // ── 2. enrich ───────────────────────────────────────────────────────────────
  // A mutable cell bag per row, keyed by matterId for O(1) attach.
  const cellsByMatter = new Map<string, Record<string, CaseloadCell>>(matterIds.map((id) => [id, {}]));
  for (const contributor of deps.contributors) {
    // Best-effort + isolated: one contributor throwing must NOT blank the whole
    // caseload — the row keeps its spine + any healthy contributors' cells.
    try {
      const result = contributor.enrich({ matterIds, principal });
      for (const [matterId, cell] of result) {
        const bag = cellsByMatter.get(matterId);
        if (bag !== undefined) bag[contributor.key] = cell;
      }
    } catch (err) {
      deps.onContributorError?.(contributor.key, err);
    }
  }

  return allowed.map((m) => ({
    matterId: m.id,
    studentName: m.title,
    cells: cellsByMatter.get(m.id) ?? {},
  }));
}

/** Distinct edge objects (matter ids) — an edge of any predicate makes a matter a candidate. */
function uniqueMatterIds(edges: ReadonlyArray<Edge>): string[] {
  const seen = new Set<string>();
  for (const e of edges) seen.add(e.object);
  return [...seen];
}
