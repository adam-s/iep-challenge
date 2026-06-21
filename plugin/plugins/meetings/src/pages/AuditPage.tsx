import type { ReactNode } from "react";
import {
  DetailWorkspace,
  Link,
  PersonaGate,
  type PageRenderContext,
} from "@plugin/ui";
import { identityApiRef } from "@plugin/core";
import { notFound } from "@plugin/runtime";
import { feedApiRef } from "@plugin/plugin-feed/apiRefs";
import { directoryApiRef } from "@plugin/plugin-directory/apiRefs";
import { AuditTrail } from "../components/AuditTrail.js";
import { MeetingStateChip } from "../components/MeetingStateChip.js";
import { meetingsApiRef } from "../apiRefs.js";
import { getMeetingsStore } from "../store.js";
import { buildMeetingInnerTabs } from "./meetingInnerTabs.js";
import { MEETINGS_FEED_SOURCE } from "../feedPush.js";

/**
 * AUDIT page is staff-only. Per the meeting-rebuild verdict (3 tabs:
 * Overview / Conversation / Compliance), the parent-facing audit view
 * was dropped — the events parents actually care about (consent,
 * notice, safeguards) surface within /compliance with parent-shaped
 * framing. The full event log is an admin/cm/sped forensic tool, not
 * a parent surface.
 */
const STAFF_KINDS: ReadonlySet<string> = new Set([
  "administrator",
  "case_manager",
  "special_ed_teacher",
]);

export async function AuditPage(ctx: PageRenderContext): Promise<ReactNode> {
  const meetingId = ctx.params["meetingId"];
  if (meetingId === undefined) notFound();
  const api = await ctx.getApi(meetingsApiRef);
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();

  if (persona?.kind === undefined || !STAFF_KINDS.has(persona.kind)) {
    return (
      <PersonaGate
        persona={persona}
        requires="administrator"
        title="Audit trail"
        surfaceDescription="Staff forensic log — admin, case manager, and special-ed teacher only. Parents see their relevant events in the Compliance tab."
      >
        {() => null}
      </PersonaGate>
    );
  }

  const meeting = api.getMeeting(meetingId);
  if (meeting === undefined) notFound();
  const store = getMeetingsStore();

  // M6: AuditTrail now reads from the feed plugin's unified
  // Post store. The meetings plugin pushed every audit-
  // significant event into the feed at activation (M2), so
  // a single listPosts filtered to this student + the
  // meetings source-plugin captures the same data the raw
  // audit_log table holds — but already humanized,
  // citation-tagged, and persona-shaped.
  const feed = await ctx.getApi(feedApiRef);
  const directory = await ctx.getApi(directoryApiRef);
  const allPeople = directory.list();
  const peopleIndex = new Map(allPeople.map((p) => [p.id, p.displayName]));
  const peopleKindIndex = new Map(
    allPeople.map((p) => [p.id, p.kind as string]),
  );
  // Filter posts to this meeting via the sourceId convention
  // documented in feedPush.ts: meeting-anchored posts have
  // sourceId starting with `${meetingId}:`, `dec:` for
  // decisions (then we filter by studentId), `consent:` for
  // consents, `audit:` for audit groups. Read everything for
  // this student from the meetings source then filter to
  // entries that belong to this meeting.
  const allPosts = feed.listPosts({
    personaId: persona.id,
    personaKind: persona.kind,
    studentId: meeting.studentId,
    sourcePlugin: MEETINGS_FEED_SOURCE,
    limit: 500,
  });
  const posts = allPosts.filter((p) => {
    // meeting-milestone posts: `${meetingId}:proposed/notice/held/finalized`
    if (p.sourceId.startsWith(`${meetingId}:`)) return true;
    // decision / audit posts carry meetingId in metadata via
    // drillRoute (`/meetings/<id>/...`).
    if (
      p.drillRoute !== undefined &&
      p.drillRoute.startsWith(`/meetings/${meetingId}`)
    ) {
      return true;
    }
    return false;
  });

  const student = store.getStudent(meeting.studentId);
  const studentName =
    student !== undefined
      ? `${student.firstName} ${student.lastName}`
      : meeting.studentId;

  return (
    <DetailWorkspace
      titleBar={{
        icon: "📓",
        title: `Audit trail — ${studentName}`,
        meta: (
          <>
            <span>
              {`Every recorded action on meeting ${meetingId.slice(0, 12)}…`}
            </span>
            <MeetingStateChip state={meeting.state} />
          </>
        ),
        actions: (
          <Link href={`/meetings/${meetingId}`} className="text-accent">
            ← Meeting
          </Link>
        ),
      }}
      innerTabs={{
        tabs: buildMeetingInnerTabs(meetingId),
        activeId: "audit",
      }}
      center={
        <AuditTrail
          posts={posts}
          peopleIndex={peopleIndex}
          peopleKindIndex={peopleKindIndex}
        />
      }
    />
  );
}
