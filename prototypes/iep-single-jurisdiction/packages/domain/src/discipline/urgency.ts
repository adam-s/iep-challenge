// Pure helper for the discipline queue: classify a deadline relative to
// today into an urgency band the UI renders consistently. Same shape as
// the classifyTriennial helper in @iep/domain/evaluations — pages
// shouldn't be reinventing this match arm by arm.

export type UrgencyBand = "overdue" | "warning" | "info";

export interface UrgencyClassification {
  band: UrgencyBand;
  daysUntilDeadline: number;
}

const MS_PER_DAY = 86_400_000;

export function classifyDeadlineUrgency(
  deadline: Date | string,
  asOf: Date,
  warningWindowDays = 2,
): UrgencyClassification {
  const deadlineDate =
    typeof deadline === "string"
      ? new Date(`${deadline}T00:00:00Z`)
      : deadline;
  const days = Math.floor(
    (deadlineDate.getTime() - asOf.getTime()) / MS_PER_DAY,
  );
  if (days < 0) return { band: "overdue", daysUntilDeadline: days };
  if (days <= warningWindowDays)
    return { band: "warning", daysUntilDeadline: days };
  return { band: "info", daysUntilDeadline: days };
}

export function prettyDaysUntil(c: UrgencyClassification): string {
  const n = Math.abs(c.daysUntilDeadline);
  const word = n === 1 ? "day" : "days";
  if (c.band === "overdue") return `${n} ${word} overdue`;
  if (c.daysUntilDeadline === 0) return "Due today";
  return `${n} ${word} left`;
}
