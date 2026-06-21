/**
 * @keystone/plugin-matter-common — the matter primitive's shared contract.
 *
 * A matter is the long-lived case (a student's special-education record) that
 * workflows and documents hang off of. The load-bearing export is `matterReadPolicy`
 * — the FERPA-aware caseload gate, isomorphic (backend enforces it, a frontend
 * affords with the same evaluator). It's declared here so both tiers share one
 * definition.
 */
import { all, any, edge, kindIn, policy, principalId, target, type Expr, type Policy } from "@keystone/rights";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";

export const MATTER_PLUGIN_ID = "matter";

export interface Matter {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly identifiers: Readonly<Record<string, unknown>>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateMatterInput {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly identifiers?: Readonly<Record<string, unknown>>;
}

/** An edge from the requesting principal to the target matter (the common shape in matter.read). */
const toMatter = (predicate: string) => edge(predicate, principalId, target("matterId"));

/**
 * matter.read — who may read a matter. Faithful to plugin2's policy:
 *   - administrator / auditor: bypass;
 *   - school staff (case_manager / sped / gen-ed / evaluator / related-service):
 *     only with a CASE_MANAGES, TEACHES, or EVALUATES edge to the matter;
 *   - family: only with a GUARDIAN_OF edge;
 *   - student: only with an IS_STUDENT edge (self-advocacy at the age of majority).
 *
 * The edge clauses are fail-closed: a caller must load the principal's edges
 * (DirectoryService.edgesForSubject) and pass them to canPerform, or every
 * edge branch is undecidable → deny. `target.matterId` must be supplied.
 */
/**
 * The reusable "has access to this matter" expression — admin/auditor bypass, or
 * the persona's relationship edge to `target.matterId`. Exported so other plugins'
 * policies can require matter access as a floor (e.g. pwn.send = case_manager AND
 * matterAccessExpr), exactly as plugin2 composed `all([{role}, MATTER_ACCESS])`.
 */
export const matterAccessExpr: Expr = any(
  kindIn("administrator", "auditor"),
  all(
    kindIn("case_manager", "special_ed_teacher", "gen_ed_teacher", "evaluator", "related_service_provider"),
    any(
      toMatter(DirectoryPredicate.CASE_MANAGES),
      toMatter(DirectoryPredicate.TEACHES),
      toMatter(DirectoryPredicate.EVALUATES),
    ),
  ),
  all(kindIn("family"), toMatter(DirectoryPredicate.GUARDIAN_OF)),
  all(kindIn("student"), toMatter(DirectoryPredicate.IS_STUDENT)),
);

export const matterReadPolicy: Policy = policy("matter.read", matterAccessExpr);

/**
 * matter.create — who may open a new case (a new student record). The staff who own
 * caseloads: an administrator or a case manager. NO matter edge is required (the
 * matter doesn't exist yet) — so it's a pure role gate; the creator is wired onto
 * the new case (CASE_MANAGES) at creation so it lands on their caseload at once.
 */
export const matterCreatePolicy: Policy = policy("matter.create", kindIn("administrator", "case_manager"));
