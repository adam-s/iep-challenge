// MeetingNoticeProfile — the §300.322(b) body shape.
//
// Seven federally-required elements every meeting notice must
// carry. Each field is editable on the composer, rendered as
// prose on the notice body, and (later) gates against an empty
// state before the iep-meeting.sendNotice action will advance
// the ARD lifecycle.
//
// The §300.322(b) elements (8 fields; #8 stateAssessmentNotice is
// optional/situational, the other 7 are required to send):
//
//   1. purpose            — what the team is meeting about
//   2. dateTime           — when the meeting is (ISO-ish; composer
//                           writes a YYYY-MM-DD + HH:mm pair joined)
//   3. location           — where the meeting is (room, video link)
//   4. requiredAttendees  — who the LEA expects in the room. Free
//                           text per the rule's "informing the
//                           parents who will attend" requirement;
//                           later slices can structure this as a
//                           participant array tied to directory ids.
//   5. alternativeMeans   — phone / video options for parents who
//                           can't attend in person
//   6. parentRights       — interpretation of evaluation data
//                           plus procedural-safeguards reference
//   7. parentRequestedItems — items the parent asked to add to the
//                              agenda before the notice was sent
//   8. stateAssessmentNotice — advance notice of any state-
//                               assessment participation decision
//                               coming up at the meeting (optional;
//                               only relevant for IEPs at re-eval /
//                               annual cycles where the team picks
//                               participation in alternate vs
//                               general assessment)

export interface MeetingNoticeProfile {
  readonly purpose?: string;
  readonly dateTime?: string;
  readonly location?: string;
  readonly requiredAttendees?: string;
  readonly alternativeMeans?: string;
  readonly parentRights?: string;
  readonly parentRequestedItems?: string;
  readonly stateAssessmentNotice?: string;
}

export const MEETING_NOTICE_KEYS = [
  "purpose",
  "dateTime",
  "location",
  "requiredAttendees",
  "alternativeMeans",
  "parentRights",
  "parentRequestedItems",
  "stateAssessmentNotice",
] as const;

export type MeetingNoticeFieldKey = (typeof MEETING_NOTICE_KEYS)[number];
