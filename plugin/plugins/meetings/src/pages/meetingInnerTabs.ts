/**
 * Shared InnerTabs spec for every /meetings/:meetingId/* sub-route.
 *
 * Mid-rebuild state: the meeting-detail surface is collapsing from
 * 9 peer tabs to 3 (Overview / Conversation / Compliance). FACTORS
 * is dropping out of this list as of step 2 — factor consideration
 * is being folded INTO the decision composer (so the team records
 * what they considered alongside their decision, not as a separate
 * checkbox theatre tab). Schedule / PWN / Consent / Safeguards /
 * Signatures still appear here until subsequent steps merge them.
 */
import type { InnerTabsTab } from "@plugin/ui";

/**
 * The meeting-detail tab strip post-rebuild — three rooms:
 *
 *   Overview      — who's on the team, when meeting (or met). When
 *                   state="proposed" the Overview center surfaces
 *                   the availability heatmap + slot-picker inline,
 *                   replacing the previous standalone /schedule tab.
 *   Conversation  — what the team discussed and decided.
 *   Compliance    — legal floor: notice, consent, safeguards,
 *                   signatures (stacked sections).
 *
 * Deleted from the strip: /pwn, /consent, /safeguards, /signatures,
 * /factors, /schedule (folded into Overview), AUDIT (admin-only
 * forensic route reachable via "Full activity log →" inside
 * Compliance). Three peer tabs is the Outlook/Health Cloud
 * benchmark — nine was a corridor failure.
 */
export type MeetingInnerTabId =
  | "overview"
  | "conversation"
  | "compliance";

export function buildMeetingInnerTabs(
  meetingId: string,
): readonly InnerTabsTab[] {
  return [
    { id: "overview", label: "Overview", href: `/meetings/${meetingId}` },
    { id: "conversation", label: "Conversation", href: `/meetings/${meetingId}/conversation` },
    { id: "compliance", label: "Compliance", href: `/meetings/${meetingId}/compliance` },
  ];
}
