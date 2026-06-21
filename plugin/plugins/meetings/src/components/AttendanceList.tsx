/**
 * AttendanceList — required-role attendance grid for a meeting.
 * One row per required role; each row shows the attendee (avatar +
 * name + role) and either an "Attended" timestamp or a "Not yet"
 * placeholder. Used inside /meetings/[id].
 */
import type { ReactNode } from "react";
import { Avatar, Card, EmptyState } from "@plugin/ui";

export interface AttendanceRow {
  readonly personId: string;
  readonly displayName?: string | null;
  readonly requiredRole: string;
  readonly attendedAt: string | null;
}

export interface AttendanceListProps {
  rows: readonly AttendanceRow[];
}

const ROLE_LABEL: Record<string, string> = {
  lea_representative: "LEA rep",
  parent: "Parent",
  gen_ed_teacher: "Gen ed teacher",
  special_ed_teacher: "Special ed teacher",
  evaluator: "Evaluator",
  related_service_provider: "Related service",
  interpreter: "Interpreter",
  transition_designee: "Transition designee",
  advocate: "Advocate",
  part_c_coordinator: "Part C coordinator",
  child: "Child",
  other: "Other",
};

export function AttendanceList({ rows }: AttendanceListProps): ReactNode {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No participants invited yet"
        description="Required roles (parent, special-ed teacher, LEA representative) populate when the meeting is scheduled."
      />
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) => (
        <Card
          as="li"
          key={row.personId}
          className="flex items-center gap-3 px-4 py-2.5"
        >
          <Avatar
            name={row.displayName ?? row.personId}
            seed={row.personId}
            size={28}
          />
          <div className="min-w-0 flex-1">
            <div
              className="truncate text-sm font-medium text-ink"
              
            >
              {row.displayName ?? row.personId}
            </div>
            <div
              className="text-xs text-subtle"
              
            >
              {ROLE_LABEL[row.requiredRole] ?? row.requiredRole}
            </div>
          </div>
          <span
            className="font-mono text-label"
            style={{
              color:
                row.attendedAt !== null
                  ? "var(--ui-data)"
                  : "var(--ui-subtle)",
            }}
          >
            {row.attendedAt !== null
              ? `Attended ${new Date(row.attendedAt).toLocaleTimeString()}`
              : "Not yet"}
          </span>
        </Card>
      ))}
    </ul>
  );
}
