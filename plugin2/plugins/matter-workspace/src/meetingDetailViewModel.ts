// meetingDetailView — the meeting detail page's business logic + non-UI state
// as a pure per-request selector (component-logic-separation.md). Runs the
// matter.read gate (a meeting is matter-scoped), resolves the linked IEP doc +
// the attendee party names via the directory, and derives the status pill.
// Returns a render-ready MeetingDetailVM with the breadcrumb as segments (data,
// not JSX); MeetingDetailView formats dates + attendance status and renders
// with no API access. The thin page renders the breadcrumb and maps
// `not-found` → notFound().

import { accessControlApiRef, identityApiRef } from "@plugin/core";
import { documentApiRef } from "@plugin/document";
import { matterApiRef } from "@plugin/matter";
import { meetingApiRef } from "@plugin/plugin-meeting";
import { directoryApiRef } from "@plugin/plugin-directory";
import type { BreadcrumbSegment } from "@plugin/plugin-breadcrumb";
import type { BadgeTone, PageRenderContext } from "@plugin/ui";

export interface MeetingAttendeeVM {
  readonly key: string;
  readonly name: string;
  readonly role: string;
  readonly attended: boolean;
  readonly excused?: {
    readonly excusedAt: string | null;
    readonly writtenInputProvided: boolean;
  };
}

export type MeetingDetailVM =
  | { readonly kind: "not-found" }
  | {
      readonly kind: "ready";
      readonly matterId: string;
      readonly title: string;
      readonly trail: readonly BreadcrumbSegment[];
      readonly pill: { readonly tone: BadgeTone; readonly label: string };

      // Raw isos — the view formats them (presentation).
      readonly scheduledAt: string | null;
      readonly location: string;
      readonly convenedAt: string | null;
      readonly recessStartedAt: string | null;
      readonly adjournedAt: string | null;

      readonly attendees: readonly MeetingAttendeeVM[];
      readonly iepLink?: { readonly href: string; readonly title: string };
      readonly iepDocVersionN: number | null;
      readonly workflowHref: string;
    };

function pillForMeeting(m: {
  readonly convenedAt: string | null;
  readonly recessStartedAt: string | null;
  readonly adjournedAt: string | null;
}): { tone: BadgeTone; label: string } {
  if (m.adjournedAt !== null) return { tone: "accent", label: "Adjourned" };
  if (m.recessStartedAt !== null) return { tone: "warn", label: "Recessed" };
  if (m.convenedAt !== null) return { tone: "info", label: "In progress" };
  return { tone: "muted", label: "Scheduled" };
}

export async function meetingDetailView(
  ctx: PageRenderContext,
): Promise<MeetingDetailVM> {
  const matterId = ctx.params["matterId"] ?? "";
  const meetingId = ctx.params["meetingId"] ?? "";
  if (matterId === "" || meetingId === "") return { kind: "not-found" };

  const matters = await ctx.getApi(matterApiRef);
  const matter = matters.getMatter(matterId);
  if (matter === undefined) return { kind: "not-found" };

  const meetings = await ctx.getApi(meetingApiRef);
  const meeting = meetings.getMeeting(meetingId);
  if (meeting === undefined || meeting.matterId !== matter.id) {
    return { kind: "not-found" };
  }

  // Read gate: same matter.read policy as the document detail page. A meeting
  // is matter-scoped; whoever can read the matter can read its meetings.
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  if (persona === null || persona === undefined) return { kind: "not-found" };
  const accessControl = await ctx.getApi(accessControlApiRef);
  const readDecision = await accessControl.canRead(
    "matter.read",
    { matterId },
    { personId: persona.id, kind: persona.kind },
  );
  if (!readDecision.ok) return { kind: "not-found" };

  const directory = await ctx.getApi(directoryApiRef);
  const docs = await ctx.getApi(documentApiRef);
  const iepDoc = docs.getDocument(meeting.iepDocId);

  const attendees: MeetingAttendeeVM[] = meeting.attendees.map((a) => ({
    key: `${a.partyId}-${a.role}`,
    name: directory.getById(a.partyId)?.displayName ?? a.partyId,
    role: a.role,
    attended: a.attended,
    ...(a.excused !== undefined ? { excused: a.excused } : {}),
  }));

  const trail: BreadcrumbSegment[] = [
    { label: "Matters", href: "/" },
    { label: matter.title, href: `/matters/${matter.id}` },
    { label: "Meeting" },
  ];

  return {
    kind: "ready",
    matterId: matter.id,
    title: iepDoc?.title ?? "IEP team meeting",
    trail,
    pill: pillForMeeting(meeting),
    scheduledAt: meeting.scheduledAt,
    location: meeting.location,
    convenedAt: meeting.convenedAt,
    recessStartedAt: meeting.recessStartedAt,
    adjournedAt: meeting.adjournedAt,
    attendees,
    ...(iepDoc !== undefined
      ? {
          iepLink: {
            href: `/matters/${matter.id}/documents/${iepDoc.id}`,
            title: iepDoc.title,
          },
        }
      : {}),
    iepDocVersionN: meeting.iepDocVersionN,
    workflowHref: `/matters/${matter.id}/workflows/${meeting.workflowId}`,
  };
}
