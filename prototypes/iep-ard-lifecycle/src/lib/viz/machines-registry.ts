/**
 * Slim ARD-only machine registry. One machine, one label, one summary, one
 * legal anchor. Mirrors the case-mgmt registry shape so the StateChartView
 * code can be ported verbatim.
 */

import type { AnyStateMachine } from "xstate";
import { ardLifecycleMachine } from "@/lib/machines/ard-lifecycle";

export type MachineId = "ard-lifecycle";

export const MACHINE_BY_ID: Record<MachineId, AnyStateMachine> = {
  "ard-lifecycle": ardLifecycleMachine,
};

export const MACHINE_LABEL: Record<MachineId, string> = {
  "ard-lifecycle": "ARD lifecycle",
};

export const MACHINE_SUMMARY: Record<MachineId, string> = {
  "ard-lifecycle":
    "Texas ARD meeting workflow: propose → notice → meeting (with 10-school-day recess) → recording → finalize, or written amendment without meeting.",
};

export const MACHINE_LEGAL_ANCHOR: Partial<Record<MachineId, string>> = {
  "ard-lifecycle": "19 TAC §89.1050 · 34 CFR §300.321 · §300.324(a)(4)",
};
