// Demo meetings — one row per realistic Meeting Event in the
// caseload. Idempotent: skip if a row with the same id exists.
//
// Today's seed covers two scenarios:
//   - Diego's upcoming annual review (ARD in notice_pending) →
//     scheduled meeting, not yet convened
//   - Aaliyah's recent annual review (ARD in active) → adjourned
//     meeting with full attendance recorded as historical record

import type { MeetingApi, CreateMeetingInput } from "@plugin/plugin-meeting";

interface SeedMeeting extends CreateMeetingInput {
  readonly convenedAt?: string;
  readonly adjournedAt?: string;
}

const SEED: readonly SeedMeeting[] = [
  {
    id: "mtg-diego-annual-2026",
    matterId: "matter-diego",
    workflowId: "wf-diego-ard-2026",
    iepDocId: "doc-iep-diego",
    scheduledAt: "2026-06-01T15:00:00.000Z",
    location:
      "Mariposa Elementary, Room 12 (small group room). Phone-in option available; reply to the notice for a dial-in.",
    attendees: [],
  },
  {
    id: "mtg-aaliyah-annual-2026",
    matterId: "matter-aaliyah",
    workflowId: "wf-aaliyah-ard-active",
    iepDocId: "doc-iep-aaliyah",
    scheduledAt: "2026-02-12T16:00:00.000Z",
    location: "Riverstone Prep High School, Room 322",
    convenedAt: "2026-02-12T16:03:00.000Z",
    adjournedAt: "2026-02-12T17:35:00.000Z",
    attendees: [
      { partyId: "casey-liu", role: "case_manager", attended: true },
      { partyId: "sam-davies", role: "special_ed_teacher", attended: true },
      { partyId: "avery-singh", role: "administrator", attended: true },
      { partyId: "pat-rivera", role: "family", attended: true },
    ],
  },
];

export function seedDemoMeetings(meetings: MeetingApi): {
  readonly created: number;
  readonly skipped: number;
} {
  let created = 0;
  let skipped = 0;
  for (const m of SEED) {
    if (meetings.getMeeting(m.id) !== undefined) {
      skipped += 1;
      continue;
    }
    meetings.createMeeting({
      id: m.id,
      matterId: m.matterId,
      workflowId: m.workflowId,
      iepDocId: m.iepDocId,
      scheduledAt: m.scheduledAt,
      location: m.location,
      ...(m.attendees !== undefined ? { attendees: m.attendees } : {}),
    });
    // Backfill historical timestamps for meetings that have already
    // happened in the seed timeline. Live convene/adjourn actions
    // land in the next slice — those will compose the same patch
    // call.
    if (m.convenedAt !== undefined || m.adjournedAt !== undefined) {
      meetings.updateMeeting(m.id, {
        ...(m.convenedAt !== undefined ? { convenedAt: m.convenedAt } : {}),
        ...(m.adjournedAt !== undefined ? { adjournedAt: m.adjournedAt } : {}),
      });
    }
    created += 1;
  }
  return { created, skipped };
}
