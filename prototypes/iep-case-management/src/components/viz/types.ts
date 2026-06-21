import type { GraphEdge, GraphNode, PersonaKind } from "@/types/graph";

export type MachineId = "ard-lifecycle" | "discipline" | "progress-report";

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
  /** Stable per page, e.g. `progress-report:${iepVersionId}`. */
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

export interface RightsGraphSubject {
  kind: "rights-graph";
  /** Stable per page, e.g. `student:${studentId}`. */
  id: string;
  label: string;
  /** Node id to center on. Must appear in `nodes`. */
  focusNodeId: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** Persona scope already applied; this is just for display. */
  personaKind: PersonaKind;
  /** The persona's own person node id, when present in `nodes`. */
  personaNodeId?: string;
}

export type VizSubject = StateChartSubject | RightsGraphSubject;

export type VizSubjectKind = VizSubject["kind"];
