// OBL-024 — idempotency window for "flag for revision." Repeat clicks
// during the same conversation should resolve to the same flag, but a
// different goal flagged by the same author should always create a new
// flag. The route filters candidate flags by (author, kind, window) and
// then this helper picks the matching-goal row, if any.

export type FlagCandidate = {
  id: string;
  decidedAt: Date;
  /** Stored in ardDecisions.metadata.goalId on insert. */
  metadata: { goalId?: string } | null;
};

/**
 * Return the most-recent in-window flag *for this goal*, if any. Pure;
 * the route does the SQL filter by author + 7-day window, this picks the
 * goal-matching row out of that candidate set.
 */
export function findRecentFlagForGoal(
  candidates: FlagCandidate[],
  goalId: string,
): FlagCandidate | null {
  const matching = candidates.filter((c) => c.metadata?.goalId === goalId);
  if (matching.length === 0) return null;
  matching.sort((a, b) => b.decidedAt.getTime() - a.decidedAt.getTime());
  return matching[0];
}

export const FLAG_IDEMPOTENCY_WINDOW_MS = 7 * 86_400_000;

/**
 * Compute the window start used by the SQL filter. Extracted so tests
 * can pin the constant.
 */
export function flagWindowStart(now: Date): Date {
  return new Date(now.getTime() - FLAG_IDEMPOTENCY_WINDOW_MS);
}
