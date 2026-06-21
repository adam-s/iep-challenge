// Meeting Event shape.
//
// A meeting is one occurrence of a team gathering. An ARD workflow
// may produce multiple meetings over its lifetime (recess +
// reconvene = two Meeting rows under one ARD). The Meeting carries
// what an ARD workflow row can't naturally express as a 1:N
// relationship: scheduled-vs-actual times, attendance, recording
// link, location specifics per occurrence.
//
// The Meeting is NOT a Document — it's an Event (no body, no
// versions, no signatures). It exists for operational coordination
// and post-hoc audit ("what time did the team actually convene?",
// "who attended Meeting #2 of this ARD?").

export interface MeetingAttendance {
  readonly partyId: string;
  readonly role: string;
  // Whether they actually attended (vs were excused or no-shown).
  readonly attended: boolean;
  // §300.321(e) excusal: an attendee can be excused with written
  // parent consent IF the IEP team won't discuss their area, AND
  // the excused member submits written input. Both flags get
  // captured when they're true.
  readonly excused?: {
    readonly excusedAt: string;
    readonly writtenInputProvided: boolean;
  };
}

export interface Meeting {
  readonly id: string;
  readonly matterId: string;
  // The IEP-bearing workflow that owns this meeting (ARD,
  // annual_review, reevaluation). One workflow can have N meetings
  // (recess + reconvene).
  readonly workflowId: string;
  // The IEP document this meeting is about — important so the
  // meeting record knows which version of the body the team was
  // discussing (preserved through later IEP edits).
  readonly iepDocId: string;
  // Version of the IEP doc at the moment the meeting happened.
  // Empty until convened.
  readonly iepDocVersionN: number | null;
  // ISO timestamp the meeting is/was scheduled to start.
  readonly scheduledAt: string;
  // Free-text location with whatever modality (in-person + room,
  // video link, phone). Surfaces in both the notice (composer
  // copies this) and the meeting detail page.
  readonly location: string;
  // Actual convene timestamp (null until the team convenes).
  readonly convenedAt: string | null;
  // Set when the team recesses; cleared when they reconvene (next
  // session creates a new Meeting row for the reconvene).
  readonly recessStartedAt: string | null;
  // Set on adjourn-recording-signatures transition; the meeting
  // is operationally over from this point.
  readonly adjournedAt: string | null;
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
  readonly location: string;
  readonly attendees?: readonly MeetingAttendance[];
}
