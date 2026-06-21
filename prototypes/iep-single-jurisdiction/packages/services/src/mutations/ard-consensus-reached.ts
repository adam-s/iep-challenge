import { ardConsensusSchema } from "@iep/domain/forms";
import { DEBUG } from "@iep/domain";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// "Consensus reached" transition during the minutes phase. Server-stamped
// actor; rights.canPerform iep.transition gates entry.
//
// Auto-post (messaging Phase 4 slice 2): on a successful consensus we
// materialize the plan_team thread for the iep version and append one
// `origin = "system"` message carrying the meeting_consensus payload.
// Same best-effort contract as pwn.sent / consent.decided — failures
// log but do not roll back the underlying consensus.

type ConsensusServices = Pick<
  Services,
  "db" | "audit" | "ieps" | "rights" | "ard" | "messages" | "machineDeps"
>;

type ConsensusOutput = {
  iepVersionId: string;
  // Denormalized for audit_logs.student_id — resolved by walking
  // iep_version → iep → student inside the transaction. Carried on the
  // output so the audit emit can stamp it as a top-level field.
  studentId: string;
  meetingId: string | null;
  before: { state: string };
  after: { state: string };
  at: string;
  // Populated when the plan_team auto-post landed inside the same
  // transaction. NULL on best-effort failure so the audit emit can
  // record that the inbox echo did not happen without blocking the
  // state transition.
  autoPostThreadId: string | null;
  autoPostMessageId: string | null;
};

export const ardConsensusReachedMutation: MutationDefinition<
  typeof ardConsensusSchema,
  ConsensusOutput,
  ConsensusServices
> = {
  name: "ard.consensus_reached",
  schema: ardConsensusSchema,
  policy: [],

  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      {
        kind: "iep.transition",
        iepVersionId: input.iepVersionId,
        event: "consensus_reached",
      },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);

    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("iep version not found");

    // Resolve the studentId now so the audit emit can stamp it as a
    // top-level column. Walks iep_version → iep → student.id; the iep
    // row already lives in the read-set of this transaction so the
    // extra fetch is one indexed-lookup, not a fan-out.
    const iep = await services.ieps.getIep(tx, version.iepId);
    if (!iep) throw new Error("iep not found");

    const at = new Date().toISOString();
    const beforeState = services.ard.machine.getState(version.currentSnapshot);
    const result = services.ard.machine.next(
      version.currentSnapshot,
      {
        type: "consensus_reached",
        at,
        actorPersonId: persona.personId,
      },
      services.machineDeps,
    );
    if (!result.ok) {
      throw new Error(`invalid transition for current state: ${result.reason}`);
    }
    const nextSnapshot = result.snapshot;
    const afterState = services.ard.machine.getState(nextSnapshot);

    await services.ieps.updateSnapshot(tx, input.iepVersionId, nextSnapshot);
    const current = await services.ieps.getCurrentOpenMeeting(tx, input.iepVersionId);
    if (current) {
      const ctx = services.ard.currentContext(nextSnapshot);
      await services.ieps.updateMeeting(tx, current.id, {
        participants: ctx.participants as never,
      });
    }

    // Best-effort auto-post into the plan_team thread for this IEP
    // version. The consensus transition above is the floor; if the
    // inbox echo trips (no resolvable team, materialization throws,
    // …) we log + swallow and continue. The plan-team thread carries
    // the staff voice — concise, sanctioned acronyms ride free.
    let autoPostThreadId: string | null = null;
    let autoPostMessageId: string | null = null;
    try {
      const thread = await services.messages.ensurePlanTeamThread(tx, {
        iepVersionId: input.iepVersionId,
        actingPersonId: persona.personId,
      });
      autoPostThreadId = thread.id;
      const message = await services.messages.sendSystemMessage(tx, {
        threadId: thread.id,
        kind: "meeting_consensus",
        // plan_team thread is staff-internal; the audience pill renders
        // "Plan team" and the stored body uses staff voice.
        audience: "staff",
        payload: {
          kind: "meeting_consensus",
          meetingId: current?.id ?? input.iepVersionId,
        },
      });
      autoPostMessageId = message.id;
    } catch (err) {
      DEBUG(
        "services.messages.auto-post",
        "ard.consensus_reached auto-post failed",
        () => ({
          iepVersionId: input.iepVersionId,
          meetingId: current?.id ?? null,
          err: (err as Error).message,
        }),
      );
    }

    return {
      iepVersionId: input.iepVersionId,
      studentId: iep.studentId,
      meetingId: current?.id ?? null,
      before: { state: beforeState },
      after: { state: afterState },
      at,
      autoPostThreadId,
      autoPostMessageId,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => {
    const rows: EmitAuditInput[] = [
      {
        actorPersonId: persona.personId,
        action: "ard.consensus_reached",
        resourceKind: output.meetingId ? "meeting" : "iep_version",
        resourceId: output.meetingId ?? output.iepVersionId,
        aggregateKind: "iep_version",
        aggregateId: output.iepVersionId,
        // Top-level studentId — denormalized into audit_logs.student_id
        // so feed.listForPersona's SQL gate can include this row in a
        // single pass. Resolved in mutate() via iep_version → iep.
        studentId: output.studentId,
        before: output.before,
        after: output.after,
        metadata: {
          studentId: output.studentId,
          at: output.at,
          meetingId: output.meetingId ?? undefined,
          autoPostThreadId: output.autoPostThreadId,
          autoPostMessageId: output.autoPostMessageId,
        },
      },
    ];
    // Second audit row for the inbox echo when it landed. Mirrors the
    // pwn.sent / consent.decided pattern — one row per material event
    // so the FERPA §99.32 access ledger renders "communication thread
    // updated" without splitting a multi-event row.
    if (output.autoPostMessageId && output.autoPostThreadId) {
      rows.push({
        actorPersonId: persona.personId,
        action: "message.system_posted",
        resourceKind: "communication_thread",
        resourceId: output.autoPostThreadId,
        studentId: output.studentId,
        after: {
          messageId: output.autoPostMessageId,
          kind: "meeting_consensus",
        },
        metadata: {
          studentId: output.studentId,
          iepVersionId: output.iepVersionId,
          meetingId: output.meetingId ?? undefined,
          at: output.at,
        },
      });
    }
    return rows;
  },
};
