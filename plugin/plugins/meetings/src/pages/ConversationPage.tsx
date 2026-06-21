import type { ReactNode } from "react";
import { notFound } from "@plugin/runtime";
import { identityApiRef } from "@plugin/core";
import {
  DetailWorkspace,
  Link,
  RealtimeRefresh,
  type PageRenderContext,
} from "@plugin/ui";
import { MeetingDecisionsList } from "../components/MeetingDecisionsList.js";
import { MeetingStateChip } from "../components/MeetingStateChip.js";
import { meetingsApiRef } from "../apiRefs.js";
import { getMeetingsStore } from "../store.js";
import { DecisionComposer } from "./DecisionComposer.js";
import { ReachConsensusButton } from "./ReachConsensusButton.js";
import { buildMeetingInnerTabs } from "./meetingInnerTabs.js";

/**
 * /meetings/:meetingId/conversation — the team's running record of
 * what was discussed and decided during the meeting.
 *
 * Was /notes pre-rebuild — renamed because "Notes" undersold what
 * lives here. This is the meeting's substantive record: the decision
 * composer (with factor-prompt chips folded in from the deleted
 * /factors tab), the consensus button, and the decision feed.
 *
 * Mounts MeetingDecisionsList for the read feed; adds DecisionComposer
 * (client component) for the write seam. Every recorded decision flows
 * into the same audit channel + becomes input for the PWN auto-draft
 * over in /compliance.
 *
 * Persona-aware:
 *  - case_manager / sped teacher with CASE_MANAGES edge → composer
 *    visible, decisions auto-attributed
 *  - everyone else → read-only view (composer renders but the action's
 *    policy denial surfaces the framing)
 */
export async function ConversationPage(ctx: PageRenderContext): Promise<ReactNode> {
  const meetingId = ctx.params["meetingId"];
  if (meetingId === undefined) notFound();
  const api = await ctx.getApi(meetingsApiRef);
  const identity = await ctx.getApi(identityApiRef);
  const meeting = api.getMeeting(meetingId);
  if (meeting === undefined) notFound();
  const store = getMeetingsStore();
  const student = store.getStudent(meeting.studentId);
  const studentName =
    student !== undefined
      ? `${student.firstName} ${student.lastName}`
      : meeting.studentId;
  const decisions = api.listDecisions(meetingId);
  const directory = await identity.listAvailablePersonas();
  const persona = await identity.getActivePersona();
  const displayNameOf = (id: string): string =>
    directory.find((p) => p.id === id)?.displayName ?? id;
  const canWrite =
    persona !== undefined &&
    persona !== null &&
    (persona.kind === "case_manager" ||
      persona.kind === "special_ed_teacher" ||
      persona.kind === "administrator");

  return (
    <>
      <RealtimeRefresh
        on={["meeting.decision_recorded", "meeting.consensus_reached"]}
      />
      <DetailWorkspace
        titleBar={{
          icon: "📝",
          title: `Conversation — ${studentName}`,
          meta: (
            <>
              <span>
                {decisions.length} decision
                {decisions.length === 1 ? "" : "s"} captured
              </span>
              <MeetingStateChip state={meeting.state} />
            </>
          ),
          actions: (
            <Link
              href={`/meetings/${meetingId}`}
              className="text-accent"
            >
              ← Meeting
            </Link>
          ),
        }}
        innerTabs={{
          tabs: buildMeetingInnerTabs(meetingId),
          activeId: "conversation",
        }}
        center={
          <div className="flex flex-col gap-4">
            {canWrite && <DecisionComposer meetingId={meetingId} />}
            {canWrite && decisions.length > 0 && (
              <ReachConsensusButton
                meetingId={meetingId}
                decisionCount={decisions.length}
              />
            )}
            {!canWrite && persona !== undefined && persona !== null && (
              <div
                className="rounded-[var(--ui-radius-md)] border px-4 py-3"
                style={{
                  borderColor: "var(--ui-hairline)",
                  background: "var(--ui-canvas-soft)",
                  color: "var(--ui-muted)",
                  fontSize: "var(--ui-text-body)",
                }}
              >
                You're viewing as <strong>{persona.displayName}</strong> (
                <code>{persona.kind}</code>). Recording decisions requires
                a case-manager role with a CASE_MANAGES edge to this
                student. The feed below is read-only for your persona.
              </div>
            )}
            <section className="flex flex-col gap-3">
              <h2
                style={{
                  color: "var(--ui-muted)",
                  fontSize: "var(--ui-text-label)",
                  letterSpacing: "var(--ui-tracking-eyebrow)",
                  textTransform: "uppercase",
                  fontWeight: 600,
                }}
              >
                Decisions{" "}
                <span
                  className="font-mono text-subtle"
                  
                >
                  · {String(decisions.length)}
                </span>
              </h2>
              <MeetingDecisionsList
                decisions={decisions}
                displayNameOf={displayNameOf}
              />
            </section>
          </div>
        }
      />
    </>
  );
}
