/**
 * @keystone/plugin-meeting-common — the meeting EVENT sidecar contract. A meeting
 * is the convene/recess/adjourn event attached to an ARD workflow (not a
 * document). Lifecycle is purely timestamp-based (no machine). Pure types.
 */

export const MEETING_PLUGIN_ID = "meeting";

export interface MeetingAttendance {
  readonly personId: string;
  readonly requiredRole: string;
  readonly attendedAt?: string;
  readonly excused?: boolean;
}

export interface Meeting {
  readonly id: string;
  readonly matterId: string;
  readonly workflowId: string;
  readonly iepDocId: string;
  readonly iepDocVersionN: number | undefined;
  readonly scheduledAt: string;
  readonly location: string;
  readonly convenedAt: string | undefined;
  readonly recessStartedAt: string | undefined;
  readonly adjournedAt: string | undefined;
  readonly attendees: readonly MeetingAttendance[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateMeetingInput {
  readonly id: string;
  readonly matterId: string;
  readonly workflowId: string;
  readonly iepDocId: string;
  readonly scheduledAt: string;
  readonly location?: string;
}

export interface UpdateMeetingInput {
  readonly convenedAt?: string | null;
  readonly recessStartedAt?: string | null;
  readonly adjournedAt?: string | null;
  readonly iepDocVersionN?: number | null;
  readonly location?: string;
  readonly attendees?: readonly MeetingAttendance[];
}
