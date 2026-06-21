// Shared rules about a CaseloadStudent that the UI surfaces in multiple
// places. Centralized so the stat tile, the per-row stale dot, and the
// landing-screen timeline all flag the same students.

import { parseTs } from "./time";
import type { CaseloadStudent } from "./types";

export const STALE_THRESHOLD_DAYS = 14;
const STALE_THRESHOLD_MS = STALE_THRESHOLD_DAYS * 24 * 60 * 60 * 1000;

export function isStale(r: CaseloadStudent, now: number = Date.now()): boolean {
  if (r.activeGoalCount === 0) return false;
  const last = parseTs(r.lastLoggedAt);
  if (last === null) return true; // never logged + has goals → stale
  return now - last >= STALE_THRESHOLD_MS;
}
