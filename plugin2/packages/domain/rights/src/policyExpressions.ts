// Shared PolicyExpression fragments — designed to be composed inside
// plugin policy declarations via `{ all: [<plugin role check>,
// MATTER_ACCESS_POLICY] }`.
//
// Lives in domain-rights because the matter-access shape (the five
// IDEA team-or-family edge predicates) is a domain truth — every
// plugin that gates a write on "the actor has access to this matter"
// composes the same expression. Without this, the expression gets
// copy-pasted into every plugin and predicate drift becomes the
// next bug class.

// Any persona kind with the matter-access bypass (admin / auditor)
// OR an active edge of the five team-or-family predicates to
// $target.matterId. Targets that use this MUST carry `matterId`.
export const MATTER_ACCESS_POLICY = {
  any: [
    { role: "administrator" },
    { role: "auditor" },
    {
      edge: {
        predicate: "directory.CASE_MANAGES",
        subject: "$persona.id",
        object: "$target.matterId",
      },
    },
    {
      edge: {
        predicate: "directory.GUARDIAN_OF",
        subject: "$persona.id",
        object: "$target.matterId",
      },
    },
    {
      edge: {
        predicate: "directory.TEACHES",
        subject: "$persona.id",
        object: "$target.matterId",
      },
    },
    {
      edge: {
        predicate: "directory.EVALUATES",
        subject: "$persona.id",
        object: "$target.matterId",
      },
    },
    {
      edge: {
        predicate: "directory.IS_STUDENT",
        subject: "$persona.id",
        object: "$target.matterId",
      },
    },
  ],
} as const;
