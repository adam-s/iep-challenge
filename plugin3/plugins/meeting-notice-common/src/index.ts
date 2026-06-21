/**
 * @keystone/plugin-meeting-notice-common — the §300.322(b) meeting-notice DOC
 * contract. A doc-type ("meeting_notice") with a seven-field completeness gate
 * (the same shape as PWN's §300.503 gate) and a drafted→sent lifecycle. Pure.
 */
import { z } from "zod";
import { all, any, kindIn, policy, type Policy } from "@keystone/rights";
import { matterAccessExpr } from "@keystone/plugin-matter-common";

export const MEETING_NOTICE_PLUGIN_ID = "meeting-notice";
export const MEETING_NOTICE_DOC_TYPE = "meeting_notice";

/** The seven §300.322(b) content elements a meeting notice must contain to send. */
export const MEETING_NOTICE_BODY_KEYS = [
  "purpose",
  "dateTime",
  "location",
  "requiredAttendees",
  "alternativeMeans",
  "parentRights",
  "parentRequestedItems",
] as const;
export type MeetingNoticeBodyKey = (typeof MEETING_NOTICE_BODY_KEYS)[number];

export const MEETING_NOTICE_BODY_LABELS: Record<MeetingNoticeBodyKey, string> = {
  purpose: "Why we're meeting",
  dateTime: "When",
  location: "Where",
  requiredAttendees: "Who will be there",
  alternativeMeans: "If you can't attend in person",
  parentRights: "Your rights at this meeting",
  parentRequestedItems: "Items you asked to add",
};

/**
 * The meeting-notice document profile (P6: the registered document model —
 * validated on EVERY write). The seven §300.322(b) elements plus the two
 * non-body keys this type actually carries: `iepWorkflowId` (the back-link to
 * the ARD the notice convenes) and `stateAssessmentNotice` (the state-overlay
 * field). `strict` — an unknown key never rides into a legal notice.
 */
export const MeetingNoticeProfile = z
  .object({
    ...(Object.fromEntries(MEETING_NOTICE_BODY_KEYS.map((k) => [k, z.string().optional()])) as Record<
      MeetingNoticeBodyKey,
      z.ZodOptional<z.ZodString>
    >),
    iepWorkflowId: z.string().optional(),
    stateAssessmentNotice: z.string().optional(),
  })
  .strict();
export type MeetingNoticeProfile = z.infer<typeof MeetingNoticeProfile>;

/** §300.322(b) fields missing from a notice profile (empty/whitespace/non-string = missing). [] = sendable. */
export function missingMeetingNoticeFields(profile: Readonly<Record<string, unknown>>): readonly MeetingNoticeBodyKey[] {
  return MEETING_NOTICE_BODY_KEYS.filter((key) => {
    const v = profile[key];
    return typeof v !== "string" || v.trim().length === 0;
  });
}

export const MEETING_NOTICE_STATES = ["drafted", "sent"] as const;
export type MeetingNoticeState = (typeof MEETING_NOTICE_STATES)[number];

// ── policies (case_manager OR administrator, with matter access) ─────────────
// Faithful to plugin2: administrator bypasses, case_manager needs matter access.
const author = any(kindIn("administrator"), all(kindIn("case_manager"), matterAccessExpr));
export const meetingNoticeCreatePolicy: Policy = policy("meeting-notice.create", author);
export const meetingNoticeUpdateBodyPolicy: Policy = policy("meeting-notice.updateBody", author);
export const meetingNoticeSendPolicy: Policy = policy("meeting-notice.send", author);

export const MEETING_NOTICE_TOPIC = "meeting-notice/notices";

// ── tRPC inputs ──────────────────────────────────────────────────────────────
export const CreateMeetingNoticeInput = z.object({
  matterId: z.string().min(1),
  title: z.string().min(1).max(200),
  /** optional back-link to the ARD/iep-meeting workflow this notice is for. */
  iepWorkflowId: z.string().optional(),
});
export type CreateMeetingNoticeInput = z.infer<typeof CreateMeetingNoticeInput>;

export const UpdateMeetingNoticeBodyInput = z.object({
  noticeId: z.string().min(1),
  purpose: z.string().optional(),
  dateTime: z.string().optional(),
  location: z.string().optional(),
  requiredAttendees: z.string().optional(),
  alternativeMeans: z.string().optional(),
  parentRights: z.string().optional(),
  parentRequestedItems: z.string().optional(),
  stateAssessmentNotice: z.string().optional(),
});
export type UpdateMeetingNoticeBodyInput = z.infer<typeof UpdateMeetingNoticeBodyInput>;

export const MeetingNoticeIdInput = z.object({ noticeId: z.string().min(1) });
export type MeetingNoticeIdInput = z.infer<typeof MeetingNoticeIdInput>;

export interface MeetingNoticeView {
  readonly id: string;
  readonly matterId: string;
  readonly title: string;
  readonly state: MeetingNoticeState;
  readonly authorPartyId: string;
  readonly body: Partial<Record<MeetingNoticeBodyKey, string>>;
  readonly missing: readonly MeetingNoticeBodyKey[];
}
