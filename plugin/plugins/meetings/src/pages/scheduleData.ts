/**
 * scheduleData — pure helpers extracted from the dying SchedulePage.
 *
 * These build the synthetic two-school-week candidate-slot grid + the
 * synthetic per-person availability statuses + the ranking that the
 * AvailabilityHeatmap + SlotPicker consume. Pulled out so the schedule
 * UI can render inside MeetingDetailPage's Overview (right rail card
 * when state="proposed") without re-importing the page shell.
 *
 * Pure functions — no React, no IO. The "synthetic" availability is
 * deterministic per-person/per-slot via FNV-1a hashing so the same
 * person sees the same conflicts on each render (and tests can
 * snapshot reproducibly).
 */
import type {
  AvailabilityRow,
  AvailabilitySlot,
  AvailabilityStatus,
} from "@plugin/ui";

export interface SlotWithTimestamp extends AvailabilitySlot {
  readonly at: string;
}

export interface RankedSlot {
  readonly slot: SlotWithTimestamp;
  readonly availableCount: number;
  readonly softCount: number;
  readonly hardCount: number;
  readonly index: number;
}

const DAY_NAMES: readonly string[] = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
];

/**
 * 10 candidate slots over the next ~2 school weeks (skipping weekends),
 * 9am + 2pm per weekday until we hit 10.
 */
export function buildSlots(now: Date): readonly SlotWithTimestamp[] {
  const slots: SlotWithTimestamp[] = [];
  const cursor = new Date(now);
  cursor.setHours(9, 0, 0, 0);
  while (cursor.getDay() === 0 || cursor.getDay() === 6) {
    cursor.setDate(cursor.getDate() + 1);
  }
  const datePart = (d: Date): string =>
    `${String(d.getMonth() + 1)}/${String(d.getDate())}`;
  let i = 0;
  while (slots.length < 10) {
    if (cursor.getDay() === 0 || cursor.getDay() === 6) {
      cursor.setDate(cursor.getDate() + 1);
      continue;
    }
    const morning = new Date(cursor);
    morning.setHours(9, 0, 0, 0);
    const afternoon = new Date(cursor);
    afternoon.setHours(14, 0, 0, 0);
    const dayName = DAY_NAMES[cursor.getDay()] ?? "?";
    slots.push({
      id: `slot-${String(i)}-am`,
      label: `${dayName} 9am`,
      sublabel: datePart(cursor),
      at: morning.toISOString(),
    });
    if (slots.length < 10) {
      slots.push({
        id: `slot-${String(i)}-pm`,
        label: `${dayName} 2pm`,
        sublabel: datePart(cursor),
        at: afternoon.toISOString(),
      });
    }
    cursor.setDate(cursor.getDate() + 1);
    i++;
  }
  return slots;
}

/**
 * Deterministic per-person availability via FNV-1a hash. Same person
 * always sees the same conflict pattern, so tests + visual snapshots
 * are stable.
 */
export function syntheticAvailability(
  personId: string,
  slotCount: number,
): readonly AvailabilityStatus[] {
  const out: AvailabilityStatus[] = [];
  for (let i = 0; i < slotCount; i++) {
    let h = 2166136261;
    const key = `${personId}-${String(i)}`;
    for (let c = 0; c < key.length; c++) {
      h ^= key.charCodeAt(c);
      h = Math.imul(h, 16777619);
    }
    const bucket = Math.abs(h) % 100;
    if (bucket < 55) out.push("available");
    else if (bucket < 80) out.push("soft_conflict");
    else if (bucket < 95) out.push("hard_conflict");
    else out.push("unavailable");
  }
  return out;
}

/** Rank slots by (more available people → fewer hard conflicts → earlier). */
export function rankSlots(
  slots: readonly SlotWithTimestamp[],
  rows: readonly AvailabilityRow[],
): readonly RankedSlot[] {
  return slots
    .map((slot, i): RankedSlot => {
      let available = 0;
      let soft = 0;
      let hard = 0;
      for (const r of rows) {
        const a = r.availability[i];
        if (a === "available") available++;
        else if (a === "soft_conflict") soft++;
        else if (a === "hard_conflict") hard++;
      }
      return {
        slot,
        availableCount: available,
        softCount: soft,
        hardCount: hard,
        index: i,
      };
    })
    .sort((a, b) => {
      if (b.availableCount !== a.availableCount) {
        return b.availableCount - a.availableCount;
      }
      if (a.hardCount !== b.hardCount) return a.hardCount - b.hardCount;
      return a.index - b.index;
    });
}
