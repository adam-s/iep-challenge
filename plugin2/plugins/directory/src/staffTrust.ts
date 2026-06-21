// Staff-trust constants — the set of persona kinds that, by IDEA
// + FERPA design, may see every party in the directory and every
// matter-link on every other party's profile. Family + student do
// not have this trust and are gated by a "shares matter with viewer"
// check at the caller (filterReadable over matter.read, then collect
// the parties on those matters).
//
// One source of truth, exported by plugin-directory. Both
// PeopleListPage and PersonProfilePage import this — no inline copies.
//
// Why this stays an explicit Set and is NOT lifted into a single
// declarative edge policy (an earlier note speculated it could be):
//   1. "Shares matter with viewer" is a 2-hop join — viewer→matter and
//      target→matter — over directory_edges. The policy engine
//      evaluates ONE principal's edges against a target OBJECT; it has
//      no 2-hop / intermediate-node form, so a `{ edge: SHARES_MATTER }`
//      person↔person predicate cannot be expressed without either
//      materializing a denormalized shares-matter table or adding
//      traversal to the engine. The caller-side filterReadable IS the
//      correct way to compute it today.
//   2. An explicit allowlist is deny-by-default: a NEW persona kind
//      gets directory visibility only when added here on purpose.
//      Deriving the set ("everyone except family/student") would flip
//      that to grant-by-default — wrong posture for FERPA-scoped data.
// So the "half code, half set" shape is the correct design, not debt.

export const STAFF_DIRECTORY_TRUST: ReadonlySet<string> = new Set([
  "case_manager",
  "special_ed_teacher",
  "gen_ed_teacher",
  "related_service_provider",
  "administrator",
  "evaluator",
  "auditor",
]);
