// Input validators for workflow-targeted server actions.
//
// Every action that advances a workflow first validates that the
// caller named one — the same check across all workflow-targeting
// actions, lifted here once.

import type { WorkflowApi } from "./api.js";
import { REQUIRED_ROLES, type ParticipantRecord } from "./types.js";

export function requireWorkflowId(raw: unknown, action: string): string {
  if (raw === null || typeof raw !== "object") {
    throw new Error(`${action}: input must be an object`);
  }
  const id = (raw as Record<string, unknown>)["workflowId"];
  if (typeof id !== "string" || id.length === 0) {
    throw new Error(`${action}: workflowId is required`);
  }
  return id;
}

// Resolve the access-control target for a workflow-scoped action:
// `{ workflowId, matterId }`. THROWS if the workflow row is missing —
// an action that advances an existing workflow must have one, and a
// silent `matterId: ""` fallback only turns the miss into a cryptic
// policy denial. The throw is caught by the ServerActionRegistry's
// normalize stage and surfaced as an explicit denial reason. Callers
// that need extra target keys spread the result:
//   return { ...workflowTarget(ctx.deps.workflows, id, "pwn.send"), foo };
export function workflowTarget(
  workflows: WorkflowApi,
  workflowId: string,
  action: string,
): { readonly workflowId: string; readonly matterId: string } {
  const wf = workflows.getWorkflow(workflowId);
  if (wf === undefined) {
    throw new Error(
      `${action}: workflow "${workflowId}" not found — cannot resolve access-control target`,
    );
  }
  return { workflowId, matterId: wf.matterId };
}

// Validate an attendance/participant payload before it can count toward
// a §300.321 quorum. The quorum-relevant fields are checked strictly:
// personId must be a non-empty string and requiredRole must be a known
// RequiredRole — a malformed object or a spoofed/typo'd role would
// otherwise be cast straight through and falsely satisfy (or never
// satisfy) the convene quorum. attendedAt, if present, must be a string.
// The remaining optional fields (signatureAt / agreement / excused) are
// passed through; the state machine validates posture/excusal.
export function validateParticipant(
  raw: unknown,
  action: string,
): ParticipantRecord {
  if (raw === null || typeof raw !== "object") {
    throw new Error(`${action}: participant must be an object`);
  }
  const p = raw as Record<string, unknown>;
  if (typeof p["personId"] !== "string" || p["personId"].length === 0) {
    throw new Error(`${action}: participant.personId is required`);
  }
  const role = p["requiredRole"];
  if (
    typeof role !== "string" ||
    !(REQUIRED_ROLES as readonly string[]).includes(role)
  ) {
    throw new Error(
      `${action}: participant.requiredRole "${String(role)}" is invalid — must be one of ${REQUIRED_ROLES.join(", ")}`,
    );
  }
  if (p["attendedAt"] !== undefined && typeof p["attendedAt"] !== "string") {
    throw new Error(`${action}: participant.attendedAt must be a string`);
  }
  return p as unknown as ParticipantRecord;
}
