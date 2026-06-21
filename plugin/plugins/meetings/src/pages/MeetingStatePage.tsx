import type { ReactNode } from "react";
import {
  DetailWorkspace,
  Link,
  WidgetCard,
  WidgetStatRow,
  type PageRenderContext,
} from "@plugin/ui";
import { identityApiRef } from "@plugin/core";
import { notFound } from "@plugin/runtime";
import { MeetingStateChip } from "../components/MeetingStateChip.js";
import { MeetingStateTimeline } from "../components/MeetingStateTimeline.js";
import { buildMeetingStateTree } from "../components/buildMeetingStateTree.js";
import { meetingsApiRef } from "../apiRefs.js";
import { getMeetingsStore } from "../store.js";
import { buildMeetingInnerTabs } from "./meetingInnerTabs.js";

/**
 * /meetings/:meetingId/state — full vertical compliance timeline.
 *
 * Drill-in view that renders the complete tree for one meeting in
 * isolation. The same tree (via buildMeetingStateTree) is used as
 * the at-a-glance OVERVIEW on /students/:id — that's the case-worker
 * scan-20-students-a-day surface. This page is the dedicated
 * single-meeting deep-dive (linked from the Compliance ribbon).
 */
export async function MeetingStatePage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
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
  const directory = await identity.listAvailablePersonas();
  const persona = await identity.getActivePersona();
  const nameOf = (id: string | null): string => {
    if (id === null) return "System";
    return directory.find((p) => p.id === id)?.displayName ?? id;
  };
  const viewer: { kind: string; id: string } | null =
    persona !== null && persona !== undefined
      ? { kind: persona.kind, id: persona.id }
      : null;

  const nodes = await buildMeetingStateTree(meetingId, {
    api,
    store,
    nameOf,
    viewer,
  });

  return (
    <DetailWorkspace
      titleBar={{
        icon: "🕒",
        title: `State timeline — ${studentName}`,
        meta: (
          <>
            <span>
              Every state transition that has happened or is expected.
            </span>
            <MeetingStateChip state={meeting.state} />
          </>
        ),
        actions: (
          <Link
            href={`/meetings/${meetingId}/compliance`}
            className="text-accent"
          >
            ← Compliance
          </Link>
        ),
      }}
      innerTabs={{
        tabs: buildMeetingInnerTabs(meetingId),
        activeId: "compliance",
      }}
      center={<MeetingStateTimeline nodes={nodes} />}
      right={
        <WidgetCard title="Legend" subtitle="Color encoding">
          <ul className="flex flex-col gap-2">
            <WidgetStatRow label="● Done" value="past event" />
            <WidgetStatRow label="◐ Active" value="waiting now" />
            <WidgetStatRow label="○ Future" value="expected next" />
            <WidgetStatRow label="✓ Terminal" value="branch complete" />
            <WidgetStatRow label="✗ Denied" value="blocked / refused" />
          </ul>
        </WidgetCard>
      }
    />
  );
}
