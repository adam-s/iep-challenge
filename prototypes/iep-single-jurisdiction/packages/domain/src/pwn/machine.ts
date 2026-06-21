// Prior Written Notice lifecycle — pure, no I/O, safe to import in
// client components. Honors decision-0004 (PWN and consent) and
// 34 CFR §300.503 plus TEC §29.005(d) (Spanish-mandatory delivery).
//
// Status enum is owned by `@iep/data/schema/pwn` (`pwn_status` Postgres
// enum); this module reads it as a string-literal union and adds the
// transitions + guards on top. Schema is not modified here.
//
// Lifecycle:
//
//   drafted
//     → send [validateSend]            → delivered
//     ↘ window-closes (operational)     → unacknowledged_after_window
//   delivered
//     → acknowledge [acknowledgeAllowed] → acknowledged
//     ↘ window-closes (portal only)     → unacknowledged_after_window
//   acknowledged                          (terminal)
//   unacknowledged_after_window           (terminal; deadline-calendar surfaces)
//
// Transition events:
//   - `send`  with `intent` ∈ { mail, email, portal, in_person }
//   - `acknowledge`
//   - `mark_unacknowledged_after_window` (operational: deadline calendar)
//
// `send` guard: validatePwn passes AND delivery channel selected AND
// Spanish translation present when parentLanguage === 'es'.
// `acknowledge` guard: only valid when the delivery channel was
// `portal` — mail / email / in_person record delivery but don't
// require a confirmatory ack from the parent in the system.

import { validatePwn, spanishMandatoryRouting, type PwnContent, type PwnScope, type PwnTrigger } from "./index";
import type { Machine } from "../machine";

export const PWN_STATUS_ORDER = [
  "drafted",
  "delivered",
  "acknowledged",
  "unacknowledged_after_window",
] as const;

export type PwnStatus = (typeof PWN_STATUS_ORDER)[number];

export const PWN_DELIVERY_CHANNELS = [
  "mail",
  "email",
  "portal",
  "in_person",
] as const;

export type PwnDeliveryChannel = (typeof PWN_DELIVERY_CHANNELS)[number];

/**
 * Snapshot the machine reads. Mirrors the columns on
 * `prior_written_notices` plus the validator-relevant content fields.
 * The caller (server action) is responsible for assembling this from
 * the row + any patches the user is supplying in the same request.
 */
export interface PwnSnapshot extends PwnContent {
  status: PwnStatus;
  triggerEvent: PwnTrigger;
  triggerScope: PwnScope;
  parentLanguage: string;
  /** ISO timestamp; non-null when status moved past `drafted`. */
  deliveredAt: string | null;
  /** Set when sending or when the user records an out-of-band delivery. */
  deliveryChannel: PwnDeliveryChannel | null;
  /** ISO timestamp; non-null when status === `acknowledged`. */
  acknowledgedAt: string | null;
  /** ISO timestamp; non-null when the Spanish translation has landed
   *  (OBL-021 — required before delivery if parentLanguage === `es`). */
  translatedAt: string | null;
}

export type PwnEvent =
  | { type: "send"; intent: PwnDeliveryChannel; at: string }
  | { type: "acknowledge"; at: string }
  | { type: "mark_unacknowledged_after_window"; at: string };

export type PwnTransitionResult =
  | { ok: true; to: PwnStatus }
  | { ok: false; reason: string };

/**
 * Guard for the `send` event. Three conditions must hold:
 *   1. Source state is `drafted`.
 *   2. All 7 §300.503(b) content fields are non-empty (validatePwn).
 *   3. Spanish translation present when required (OBL-021).
 *
 * The intent (delivery channel) is verified by the union type — any
 * value outside `PwnDeliveryChannel` fails at the type layer; tests
 * cover the runtime contract.
 */
export function validateSend(snapshot: PwnSnapshot): { ok: true } | { ok: false; reason: string } {
  if (snapshot.status !== "drafted") {
    return {
      ok: false,
      reason: `Cannot send: notice is in state \`${snapshot.status}\` (only \`drafted\` notices can be sent).`,
    };
  }
  const content = validatePwn({
    triggerEvent: snapshot.triggerEvent,
    triggerScope: snapshot.triggerScope,
    parentLanguage: snapshot.parentLanguage,
    actionDescription: snapshot.actionDescription,
    rationale: snapshot.rationale,
    evaluationBasis: snapshot.evaluationBasis,
    proceduralSafeguardsStatement: snapshot.proceduralSafeguardsStatement,
    parentAssistanceSources: snapshot.parentAssistanceSources,
    optionsConsidered: snapshot.optionsConsidered,
    otherRelevantFactors: snapshot.otherRelevantFactors,
  });
  if (!content.ok) {
    return {
      ok: false,
      reason: `Cannot send: ${content.reasons.length} §300.503(b) field${content.reasons.length === 1 ? "" : "s"} still incomplete. (OBL-014)`,
    };
  }
  const routing = spanishMandatoryRouting(snapshot.parentLanguage);
  if (routing.requiresTranslation && !snapshot.translatedAt) {
    return {
      ok: false,
      reason: `Cannot send: parent's native language is \`${snapshot.parentLanguage}\` and the translated copy is not on file (OBL-021 / TEC §29.005(d)).`,
    };
  }
  return { ok: true };
}

/**
 * Guard for the `acknowledge` event. Acknowledgement is only meaningful
 * for portal delivery — for mail / email / in_person the delivery
 * record itself is the receipt; the parent doesn't have a place in the
 * portal to "confirm receipt." Calling acknowledge on a non-portal PWN
 * returns ok:false rather than silently no-op'ing, so a misconfigured
 * UI surfaces the error instead of recording a misleading ack.
 */
export function validateAcknowledge(snapshot: PwnSnapshot): { ok: true } | { ok: false; reason: string } {
  if (snapshot.status !== "delivered") {
    return {
      ok: false,
      reason: `Cannot acknowledge: notice is in state \`${snapshot.status}\` (only \`delivered\` notices can be acknowledged).`,
    };
  }
  if (snapshot.deliveryChannel !== "portal") {
    return {
      ok: false,
      reason: `Cannot acknowledge: delivery channel was \`${snapshot.deliveryChannel ?? "unset"}\`, not portal. Mail / email / in-person delivery is recorded by the act itself, not by parent acknowledgement.`,
    };
  }
  return { ok: true };
}

export function nextPwnStatus(
  snapshot: PwnSnapshot,
  event: PwnEvent,
): PwnTransitionResult {
  switch (event.type) {
    case "send": {
      const guard = validateSend(snapshot);
      if (!guard.ok) return guard;
      return { ok: true, to: "delivered" };
    }
    case "acknowledge": {
      const guard = validateAcknowledge(snapshot);
      if (!guard.ok) return guard;
      return { ok: true, to: "acknowledged" };
    }
    case "mark_unacknowledged_after_window": {
      if (snapshot.status !== "delivered") {
        return {
          ok: false,
          reason: `Cannot mark unacknowledged: notice is in state \`${snapshot.status}\` (only \`delivered\` notices age out).`,
        };
      }
      if (snapshot.deliveryChannel !== "portal") {
        return {
          ok: false,
          reason: `Cannot mark unacknowledged: only portal-delivered notices have an acknowledgement window. \`${snapshot.deliveryChannel ?? "unset"}\` delivery doesn't.`,
        };
      }
      return { ok: true, to: "unacknowledged_after_window" };
    }
  }
}

export const PWN_STATUS_LABEL: Record<PwnStatus, string> = {
  drafted: "Drafted",
  delivered: "Delivered",
  acknowledged: "Acknowledged",
  unacknowledged_after_window: "Unacknowledged after window",
};

export const PWN_DELIVERY_CHANNEL_LABEL: Record<PwnDeliveryChannel, string> = {
  mail: "Mail",
  email: "Email",
  portal: "Family portal",
  in_person: "In person",
};

/* ============================================================================
 * Machine adapter — see packages/domain/src/machine.ts for the contract.
 *
 * The adapter lifts `nextPwnStatus`'s `{ ok, to: status }` into a full
 * snapshot by stamping the event-specific delivery/ack/window metadata
 * onto the returned snapshot. Callers receive the fully-projected
 * snapshot, matching every other machine in the registry.
 * ========================================================================== */

export const pwnMachine: Machine<PwnSnapshot, PwnEvent> = {
  id: "pwn",
  label: "Prior written notice lifecycle",
  stateOrder: PWN_STATUS_ORDER,
  stateLabel: PWN_STATUS_LABEL,
  next: (snapshot, event) => {
    const r = nextPwnStatus(snapshot, event);
    if (!r.ok) return { ok: false, reason: r.reason };
    switch (event.type) {
      case "send":
        return {
          ok: true,
          snapshot: {
            ...snapshot,
            status: r.to,
            deliveredAt: event.at,
            deliveryChannel: event.intent,
          },
        };
      case "acknowledge":
        return {
          ok: true,
          snapshot: {
            ...snapshot,
            status: r.to,
            acknowledgedAt: event.at,
          },
        };
      case "mark_unacknowledged_after_window":
        return {
          ok: true,
          snapshot: { ...snapshot, status: r.to },
        };
    }
  },
  getState: (snap) => snap.status,
};
