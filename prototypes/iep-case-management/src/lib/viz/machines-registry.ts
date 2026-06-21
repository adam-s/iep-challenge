import type { AnyStateMachine } from "xstate";
import { ardLifecycleMachine } from "@/lib/machines/ard-lifecycle";
import { disciplineMachine } from "@/lib/machines/discipline";
import { progressReportMachine } from "@/lib/machines/progress-report";
import type { MachineId } from "@/components/viz/types";

/**
 * Single source of truth mapping `MachineId` → xstate machine config. Used by
 * the viz layer to introspect the structure without having to import all
 * machines into every consumer.
 */
export const MACHINE_BY_ID: Record<MachineId, AnyStateMachine> = {
  "ard-lifecycle": ardLifecycleMachine,
  discipline: disciplineMachine,
  "progress-report": progressReportMachine,
};

export const MACHINE_LABEL: Record<MachineId, string> = {
  "ard-lifecycle": "ARD lifecycle",
  discipline: "Discipline removals",
  "progress-report": "Progress report",
};

/** Plain-language summary shown in the right rail when a chart is selected. */
export const MACHINE_SUMMARY: Record<MachineId, string> = {
  "ard-lifecycle":
    "Texas ARD meeting workflow: propose → notice → meeting (with 10-school-day recess) → recording → finalize, or written amendment without meeting.",
  discipline:
    "Removal-day counter with manifestation-determination branching and IAES placement for special-circumstance offenses.",
  "progress-report":
    "Quarterly progress-report lifecycle: draft → in-review → approved, with a change-request loop.",
};

/** Statute / regulation anchor — appears beside the title in the modal. */
export const MACHINE_LEGAL_ANCHOR: Partial<Record<MachineId, string>> = {
  "ard-lifecycle": "19 TAC §89.1050 · 34 CFR §300.321",
  discipline: "34 CFR §300.530 · 19 TAC §89.1053",
  "progress-report": "34 CFR §300.320(a)(3)",
};
