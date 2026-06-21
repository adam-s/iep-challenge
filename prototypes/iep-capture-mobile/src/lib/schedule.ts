// Synthesized day schedule. The product doesn't yet have a real schedule
// table — we derive a deterministic, plausible-looking school day from the
// caseload so the Today screen can demo the experience. Same teacher + same
// caseload + same date → same blocks.
//
// When the real Block table lands, replace `synthesizeSchedule` with a
// fetched list and keep the rest of the file untouched.

import type { CaseloadStudent } from "./types";
import { isStale } from "./caseload-rules";

// 30-minute blocks across a typical SPED-pull-out day. Lunch at 12:00 is
// excluded so the strip doesn't show a misleading "session" during a non-
// working period.
const DAY_START_MIN = 8 * 60 + 30; // 08:30
const DAY_END_MIN = 15 * 60; // 15:00
const BLOCK_MIN = 30;
const LUNCH_START_MIN = 12 * 60; // 12:00
const LUNCH_END_MIN = 12 * 60 + 30; // 12:30

export type ScheduleBlock = {
  studentId: string;
  studentName: string;
  // Block bounds expressed as minutes-since-midnight in the device's local
  // timezone — ScheduleStrip math is timezone-naïve on purpose so the visual
  // matches whatever the teacher reads off the wall clock.
  startMin: number;
  endMin: number;
  // Visual signal — derived from the row's stale flag so the strip and the
  // Caseload show identical "needs attention" amber for the same student.
  stale: boolean;
};

export function synthesizeSchedule(students: CaseloadStudent[]): ScheduleBlock[] {
  // Deterministic ordering: alphabetical by display name. The same student
  // always gets the same time slot during a given day, so a teacher who
  // glances twice in five minutes sees the same block where it was.
  const order = [...students].sort((a, b) =>
    (a.preferredName ?? a.legalName).localeCompare(b.preferredName ?? b.legalName),
  );

  // Spread blocks across the full work day with breathing room between
  // sessions (a teacher's day isn't back-to-back; transitions, charting,
  // hallway moments fill the gaps). Lunch is excluded from the divisor so
  // we get a natural gap mid-day.
  const usefulMin = DAY_END_MIN - DAY_START_MIN - (LUNCH_END_MIN - LUNCH_START_MIN);
  const slotMin = order.length > 0 ? Math.floor(usefulMin / order.length) : BLOCK_MIN;

  const blocks: ScheduleBlock[] = [];
  let cursor = DAY_START_MIN;
  for (const s of order) {
    if (cursor < LUNCH_END_MIN && cursor + BLOCK_MIN > LUNCH_START_MIN) {
      cursor = LUNCH_END_MIN;
    }
    if (cursor + BLOCK_MIN > DAY_END_MIN) break;
    blocks.push({
      studentId: s.id,
      studentName: s.preferredName ?? s.legalName,
      startMin: cursor,
      endMin: cursor + BLOCK_MIN,
      stale: isStale(s),
    });
    cursor += slotMin;
  }
  return blocks;
}

export function dayBoundsMin(): { start: number; end: number } {
  return { start: DAY_START_MIN, end: DAY_END_MIN };
}

// Now in minutes-since-midnight. Pulled out so tests can inject a fixed
// time without monkey-patching Date.
export function minutesNow(now: Date = new Date()): number {
  return now.getHours() * 60 + now.getMinutes();
}

// Find which block contains `nowMin`, if any. Used by the now-card to flip
// between "in session: K. Ramirez" and "between sessions: next at 10:30".
export function findCurrentBlock(
  blocks: ScheduleBlock[],
  nowMin: number,
): ScheduleBlock | null {
  for (const b of blocks) {
    if (nowMin >= b.startMin && nowMin < b.endMin) return b;
  }
  return null;
}

export function findNextBlock(
  blocks: ScheduleBlock[],
  nowMin: number,
): ScheduleBlock | null {
  for (const b of blocks) {
    if (b.startMin > nowMin) return b;
  }
  return null;
}

export function formatHM(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const ampm = h >= 12 ? "pm" : "am";
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${m.toString().padStart(2, "0")}${ampm}`;
}
