/**
 * Copywriter — composers that build plain-language sentences from schema
 * shapes. Use these wherever a surface needs to render "what's the situation"
 * in user voice.
 */

import {
  type EdgePredicate,
  describeStatus,
  nounForNodeKind,
  type NodeKind,
  verbForPredicate,
} from "./predicates";

export interface PersonRef {
  name: string;
  /** Optional possessive form (e.g. "Ana's mother"). */
  possessive?: string;
}

/**
 * Construct "{subject} {verb} {object}". Both subject and object are display
 * names; this is for sentence-level rendering, not graph debug output.
 */
export function predicateSentence(
  subject: string,
  predicate: EdgePredicate,
  object: string,
): string {
  return `${subject} ${verbForPredicate(predicate)} ${object}`;
}

/**
 * Notice rendering. Replaces the chip-row + bulleted-list + arrow-path pile.
 *
 *   noticeAcknowledgmentSentence(
 *     { name: "Ms. Rivera" }, "Ana Reyes", 3
 *   )
 *   → "Ms. Rivera hasn't acknowledged Ana Reyes's IEP — delivered 3 days ago"
 */
export function noticeAcknowledgmentSentence(
  recipient: PersonRef,
  studentName: string,
  daysSinceDelivery: number,
): string {
  const tail =
    daysSinceDelivery <= 0
      ? "delivered today"
      : daysSinceDelivery === 1
        ? "delivered 1 day ago"
        : `delivered ${daysSinceDelivery} days ago`;
  return `${recipient.name} hasn't acknowledged ${studentName}'s IEP — ${tail}`;
}

/**
 * Action verb for a given (notice) status. Used to pick the verb on an
 * ActionRow tied to a notice row.
 */
export function actionForNoticeStatus(status: string): string {
  switch (status) {
    case "drafted":
      return "Send notice";
    case "delivered":
      return "Send reminder";
    case "acknowledged":
      return "View";
    case "bounced":
      return "Try different channel";
    default:
      return "Open";
  }
}

/**
 * Plain-language consent prompt for a family member.
 */
export function consentDecisionPrompt(
  consentType: string,
  studentFirstName: string,
): string {
  switch (consentType) {
    case "initial_evaluation":
      return `${studentFirstName}'s school wants to do a full evaluation to understand how to support him/her best.`;
    case "reevaluation":
      return `${studentFirstName} is due for a check-in evaluation to make sure the current plan still fits.`;
    case "initial_placement":
      return `Based on the evaluation, the team is proposing a special-education plan for ${studentFirstName}.`;
    case "release_of_records":
      return `Someone is asking permission to see ${studentFirstName}'s records.`;
    default:
      return `Please review the request about ${studentFirstName}.`;
  }
}

/**
 * One-sentence "what this means for {name}" expansion for a notice.
 */
export function whatThisMeansFor(
  studentFirstName: string,
  noticeKind: string,
): string {
  switch (noticeKind) {
    case "pwn_evaluation":
      return `The school is letting you know it plans to evaluate ${studentFirstName}. You have the right to ask questions or refuse.`;
    case "pwn_placement_change":
      return `The school is proposing a change to where or how ${studentFirstName} is served. Your input shapes the decision.`;
    case "annual_iep_review":
      return `${studentFirstName}'s IEP team is meeting to review and update the plan for the year.`;
    case "manifestation_determination":
      return `The school is deciding whether a recent behavior was related to ${studentFirstName}'s disability. The outcome shapes what happens next.`;
    default:
      return `An action involving ${studentFirstName} needs your attention.`;
  }
}

/**
 * Convenience re-exports for callers that want a one-stop import.
 */
export { describeStatus, nounForNodeKind, type NodeKind };
