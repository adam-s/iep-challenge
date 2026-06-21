import type { MachineId } from "@/lib/viz/machines-registry";

export type { MachineId };

export interface TrajectoryStep {
  /** Event name (machine event type, not raw audit action). */
  event: string;
  /** State we left. */
  from: string;
  /** State we entered (may equal `from` for actions-only events). */
  to: string;
  /** ISO timestamp of the audit event. */
  at: string;
  /** Person who fired the event, when known. */
  actorPersonId?: string;
}

export interface StateChartSubject {
  kind: "state-chart";
  /** Stable per page, e.g. `ard-lifecycle:${meetingId}`. */
  id: string;
  /** Human label shown in left rail and badge tooltip. */
  label: string;
  /** Which machine this snapshot is from. */
  machineId: MachineId;
  /** Current state value (xstate v5 snapshot.value for flat machines). */
  currentState: string;
  /** Replayed trajectory derived from audit events. Last entry is most recent. */
  trajectory: TrajectoryStep[];
  /** Statute / regulation anchor describing the lifecycle, if known. */
  legalAnchor?: string;
}
