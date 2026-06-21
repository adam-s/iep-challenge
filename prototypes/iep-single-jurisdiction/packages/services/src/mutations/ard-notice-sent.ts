import { ardSendNoticeSchema } from "@iep/domain/forms";
import { DEBUG } from "@iep/domain";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Auto-post (messaging Phase 4): on a successful notice-send that
// creates a NEW meeting row (the "annual" branch where no current
// open meeting existed) we materialize the parent_cm_1to1 thread for
// the student and append one `origin = "system"` message carrying
// the meeting_scheduled payload. The auto-post is best-effort —
// failures log but do not roll back the underlying state transition.
//
// Phase 5 will also fan-out to the plan_team thread; that path lights
// up when the plan-team thread-materialization helper lands (Agent A).
// Until then we only post to parent_cm_1to1.
//
// We resolve the student via getIep(version.iepId) so the auto-post
// can identify the conversation thread without re-loading the version
// snapshot.

type Need = Pick<
  Services,
  "db" | "audit" | "ieps" | "rights" | "ard" | "messages" | "machineDeps"
>;
type Out = {
  iepVersionId: string;
  studentId: string | null;
  meetingId: string;
  meetingCreated: boolean;
  meetingSubtype: string;
  before: { state: string };
  after: { state: string };
  sentAt: string;
  autoPostThreadId: string | null;
  autoPostMessageId: string | null;
};

export const ardNoticeSentMutation: MutationDefinition<
  typeof ardSendNoticeSchema,
  Out,
  Need
> = {
  name: "ard.notice_sent",
  schema: ardSendNoticeSchema,
  policy: [],
  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      { kind: "iep.transition", iepVersionId: input.iepVersionId, event: "send_notice" },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);
    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("iep version not found");

    const sentAt = new Date().toISOString();
    const result = services.ard.machine.next(
      version.currentSnapshot,
      {
        type: "send_notice",
        sentAt,
        actorPersonId: persona.personId,
      },
      services.machineDeps,
    );
    if (!result.ok) {
      throw new Error(`invalid transition for current state: ${result.reason}`);
    }
    const nextSnapshot = result.snapshot;
    const before = { state: services.ard.machine.getState(version.currentSnapshot) };
    const after = { state: services.ard.machine.getState(nextSnapshot) };

    await services.ieps.updateSnapshot(tx, input.iepVersionId, nextSnapshot);
    const current = await services.ieps.getCurrentOpenMeeting(tx, input.iepVersionId);
    let meetingId: string;
    let meetingCreated = false;
    let meetingSubtype: string;
    if (current) {
      await services.ieps.updateMeeting(tx, current.id, {
        noticeSentAt: new Date(sentAt),
      });
      meetingId = current.id;
      meetingSubtype = current.subtype;
    } else {
      const created = await services.ieps.createMeeting(tx, {
        iepVersionId: input.iepVersionId,
        subtype: "annual",
        noticeSentAt: new Date(sentAt),
      });
      meetingId = created.id;
      meetingCreated = true;
      meetingSubtype = created.subtype;
    }

    // Resolve studentId for the auto-post + downstream audit.
    const iep = await services.ieps.getIep(tx, version.iepId);
    const studentId = iep?.studentId ?? null;

    // Best-effort auto-post into the parent ↔ CM 1:1 thread. Fires only
    // when a NEW meeting row was created — re-sending a notice for an
    // already-open meeting is a clarification, not a new meeting event
    // worth re-announcing to the family inbox.
    let autoPostThreadId: string | null = null;
    let autoPostMessageId: string | null = null;
    if (meetingCreated && studentId) {
      try {
        const thread = await services.messages.ensureParentCmThread(tx, {
          studentId,
          actingPersonId: persona.personId,
        });
        autoPostThreadId = thread.id;
        const message = await services.messages.sendSystemMessage(tx, {
          threadId: thread.id,
          kind: "meeting_scheduled",
          // parent_cm_1to1 thread → family voice persisted; the staff
          // CM page re-renders staff voice from relatedEvent.payload.
          audience: "family",
          payload: {
            kind: "meeting_scheduled",
            meetingId,
            meetingKind: meetingSubtype,
            // ISO date (YYYY-MM-DD) — the renderer drops it verbatim into
            // the body; locale-aware formatting is the UI's job.
            date: sentAt.slice(0, 10),
          },
        });
        autoPostMessageId = message.id;
      } catch (err) {
        DEBUG(
          "services.messages.auto-post",
          "ard.notice_sent auto-post failed",
          () => ({
            iepVersionId: input.iepVersionId,
            meetingId,
            studentId,
            err: (err as Error).message,
          }),
        );
      }
    }

    return {
      iepVersionId: input.iepVersionId,
      studentId,
      meetingId,
      meetingCreated,
      meetingSubtype,
      before,
      after,
      sentAt,
      autoPostThreadId,
      autoPostMessageId,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => {
    const rows: EmitAuditInput[] = [
      {
        actorPersonId: persona.personId,
        action: "ard.notice_sent",
        resourceKind: "meeting",
        resourceId: output.meetingId,
        aggregateKind: "iep_version",
        aggregateId: output.iepVersionId,
        before: output.before,
        after: output.after,
        metadata: {
          sentAt: output.sentAt,
          meetingId: output.meetingId,
          autoPostThreadId: output.autoPostThreadId,
          autoPostMessageId: output.autoPostMessageId,
        },
      },
    ];
    if (output.autoPostMessageId && output.autoPostThreadId) {
      rows.push({
        actorPersonId: persona.personId,
        action: "message.system_posted",
        resourceKind: "communication_thread",
        resourceId: output.autoPostThreadId,
        after: {
          messageId: output.autoPostMessageId,
          kind: "meeting_scheduled",
        },
        metadata: {
          studentId: output.studentId,
          meetingId: output.meetingId,
          meetingSubtype: output.meetingSubtype,
          sentAt: output.sentAt,
        },
      });
    }
    return rows;
  },
};
