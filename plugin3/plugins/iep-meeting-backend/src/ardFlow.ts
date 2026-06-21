/**
 * The ARD lifecycle machine (§300.322): proposed → notice_pending → in_meeting →
 * reconciled → adjourned_recording → {active | active_with_exceptions | rejected},
 * with recess/forced/transferred/superseded branches (11 states). The THREE exits
 * from the signing window are the §300.300 parent-response outcomes — the parent's
 * posture (agree / agree-with-exceptions / disagree) picks which completion event
 * the iep plugin fires. Pure state transitions — the §300.321 quorum gate and the
 * §300.530 recess carve-outs are enforced as router PRE-CHECKS over the workflow
 * row (the FlowStore has no context hydration, so guards that need
 * requiredRoles/participants/flags can't read them in the machine). Events carry
 * no payload; timing lives in the workflow row + the audit log.
 */
import { setup } from "xstate";
import { defineFlow } from "@keystone/state-machine";
import { ARD_MACHINE_ID } from "@keystone/plugin-iep-meeting-common";

export type ArdEvent =
  | { type: "send_notice" }
  | { type: "waive_5_day_notice" }
  | { type: "convene_meeting" }
  | { type: "consensus_reached" }
  | { type: "disagree" }
  | { type: "waive_recess" }
  | { type: "reconvene" }
  | { type: "force_implementation" }
  | { type: "finalize_forced" }
  | { type: "sign_agreement" }
  | { type: "signatures_complete" }
  | { type: "signatures_complete_with_exceptions" }
  | { type: "signatures_rejected" }
  | { type: "adopt_as_transferred" }
  | { type: "supersede" };

const scope = setup({ types: { events: {} as ArdEvent } });

export const ardFlowMachine = defineFlow(
  scope.createMachine({
    id: ARD_MACHINE_ID,
    initial: "proposed",
    states: {
      proposed: {
        on: {
          send_notice: "notice_pending",
          waive_5_day_notice: "in_meeting",
          adopt_as_transferred: "active",
        },
      },
      notice_pending: { on: { convene_meeting: "in_meeting" } },
      in_meeting: {
        on: {
          consensus_reached: "reconciled",
          disagree: "recess_pending",
          waive_recess: "adjourned_recording",
        },
      },
      reconciled: { on: { sign_agreement: "adjourned_recording" } },
      recess_pending: { on: { reconvene: "in_meeting", force_implementation: "forced_implementation" } },
      adjourned_recording: {
        on: {
          signatures_complete: "active",
          signatures_complete_with_exceptions: "active_with_exceptions",
          signatures_rejected: "rejected",
        },
      },
      forced_implementation: { on: { finalize_forced: "active" } },
      active: { on: { supersede: "superseded" } },
      // Partially in force (§300.300 partial consent): the accepted portions are
      // implemented now; a later full agreement or a new cycle supersedes it.
      active_with_exceptions: { on: { supersede: "superseded" } },
      // The family declined the proposed IEP — terminal; a NEW ARD cycle (or due
      // process) follows. Nothing from this cycle binds.
      rejected: { type: "final" },
      superseded: { type: "final" },
    },
  }),
);
