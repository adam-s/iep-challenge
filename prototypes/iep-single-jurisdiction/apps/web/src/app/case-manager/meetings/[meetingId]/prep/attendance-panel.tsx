"use client";

import type { ARDRequiredRole } from "@iep/domain/machines";
import { useActionState } from "react";
import { markAttendedAction, type AttendActionState } from "./actions";

export interface AttendanceRow {
  personId: string;
  displayName: string;
  requiredRole: ARDRequiredRole;
  attended: boolean;
}

export interface AttendanceRoleGroup {
  role: ARDRequiredRole;
  roleLabel: string;
  rows: AttendanceRow[];
  /** True when at least one row in this group is attended. Used to render
   * the quorum indicator next to the role label. */
  satisfied: boolean;
}

interface AttendancePanelProps {
  iepVersionId: string;
  meetingId: string;
  groups: AttendanceRoleGroup[];
  /** Number of required roles still missing an attended participant. */
  missingCount: number;
}

export function AttendancePanel({
  iepVersionId,
  meetingId,
  groups,
  missingCount,
}: AttendancePanelProps) {
  return (
    <section
      className="rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between border-b px-5 py-3"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <div>
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            In meeting · attendance
          </div>
          <h3
            className="mt-1 font-semibold tracking-tight"
            style={{ fontSize: 15, color: "var(--shell-ink)" }}
          >
            Who&rsquo;s here today?
          </h3>
        </div>
        <QuorumChip missingCount={missingCount} />
      </header>

      <ul className="divide-y" style={{ borderColor: "var(--shell-hairline)" }}>
        {groups.map((g) => (
          <li key={g.role} className="px-5 py-4">
            <div className="flex items-baseline gap-2">
              <span
                className="text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{ color: "var(--shell-muted)" }}
              >
                {g.roleLabel}
              </span>
              {g.satisfied ? (
                <span
                  className="text-[10px] font-medium"
                  style={{ color: "#1f6b3a" }}
                >
                  · present
                </span>
              ) : (
                <span
                  className="text-[10px] font-medium"
                  style={{ color: "#a13434" }}
                >
                  · not yet
                </span>
              )}
            </div>
            {g.rows.length === 0 ? (
              <p
                className="mt-2 text-xs"
                style={{ color: "var(--shell-muted)" }}
              >
                No one on file for this role. Add a participant from the team
                directory.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {g.rows.map((r) => (
                  <ParticipantRow
                    key={r.personId}
                    iepVersionId={iepVersionId}
                    meetingId={meetingId}
                    row={r}
                  />
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ParticipantRow({
  iepVersionId,
  meetingId,
  row,
}: {
  iepVersionId: string;
  meetingId: string;
  row: AttendanceRow;
}) {
  const bound = markAttendedAction.bind(
    null,
    iepVersionId,
    meetingId,
    row.personId,
    row.requiredRole,
  );
  const [state, formAction, pending] = useActionState<AttendActionState>(
    bound,
    undefined,
  );

  const attended = row.attended || state?.ok === true;
  const error = state && state.ok === false ? state.error : null;

  return (
    <li className="flex items-center justify-between gap-3">
      <div className="text-sm" style={{ color: "var(--shell-ink)" }}>
        {row.displayName}
      </div>
      {attended ? (
        <span
          className="rounded-md px-2 py-0.5 text-xs font-medium"
          style={{ background: "#eaf7f0", color: "#1f6b3a" }}
        >
          ✓ Attended
        </span>
      ) : (
        <form action={formAction} className="flex items-center gap-2">
          {error ? (
            <span className="text-xs font-medium" style={{ color: "#a13434" }}>
              {error}
            </span>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="rounded-md border bg-white px-3 py-1 text-xs font-medium disabled:opacity-50"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            {pending ? "Saving…" : "Mark attended"}
          </button>
        </form>
      )}
    </li>
  );
}

function QuorumChip({ missingCount }: { missingCount: number }) {
  if (missingCount === 0) {
    return (
      <span
        className="rounded-md px-2 py-1 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ background: "#eaf7f0", color: "#1f6b3a" }}
      >
        Quorum met
      </span>
    );
  }
  return (
    <span
      className="rounded-md border px-2 py-1 text-[10px] font-medium uppercase tracking-[0.14em]"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-muted)",
      }}
    >
      {missingCount} role{missingCount === 1 ? "" : "s"} unmet
    </span>
  );
}
