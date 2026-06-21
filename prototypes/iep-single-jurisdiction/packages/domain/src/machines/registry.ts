// Cross-cutting machine registry. Every state machine in @iep/domain
// implements the same `Machine<Snap, Event, Init>` interface (see
// packages/domain/src/machine.ts), so generic tooling — visualization,
// admin chart pages, forensic-replay shells — can iterate over the
// registry without knowing which backing (xstate vs hand-rolled
// reducer) each one uses.
//
// Registering a new machine here is a single line. The label / summary
// / legal anchor maps stay narrowly typed against `MachineId`; the rest
// of the system reads `MACHINE_BY_ID[id]` and the unified Machine API
// without per-machine special-casing.

import type { AnyStateMachine } from "xstate";
import type { AnyMachine } from "../machine";
import { ardMachine, ardLifecycleMachine } from "./ard";
import { disciplineMachine } from "../discipline";
import { evaluationsMachine } from "../evaluations";
import { pwnMachine } from "../pwn";
import { transferMachine } from "../transfer";

export type MachineId =
  | "ard-lifecycle"
  | "discipline"
  | "evaluations"
  | "pwn"
  | "transfer";

export const MACHINE_BY_ID: Record<MachineId, AnyMachine> = {
  "ard-lifecycle": ardMachine as AnyMachine,
  discipline: disciplineMachine as AnyMachine,
  evaluations: evaluationsMachine as AnyMachine,
  pwn: pwnMachine as AnyMachine,
  transfer: transferMachine as AnyMachine,
};

export const MACHINE_LABEL: Record<MachineId, string> = {
  "ard-lifecycle": "ARD lifecycle",
  discipline: "Discipline lifecycle",
  evaluations: "Evaluation lifecycle",
  pwn: "Prior written notice lifecycle",
  transfer: "Inter-district transfer lifecycle",
};

export const MACHINE_SUMMARY: Record<MachineId, string> = {
  "ard-lifecycle":
    "Texas ARD meeting workflow: propose → notice → meeting (with 10-school-day recess) → recording → finalize, or written amendment without meeting.",
  discipline:
    "Per-student-per-school-year discipline placement state: regular → tracking (day 11+) → IAES / stay-put / re-entry → resolved. Cumulative-removal threshold + manifestation determination interlocks.",
  evaluations:
    "Forward-only evaluation lifecycle: consent pending → in progress → report drafted → finalized → eligibility determined. Per-state guards enforce §300.305 / OBL-006.",
  pwn:
    "Prior Written Notice: drafted → delivered → acknowledged (portal only) or unacknowledged after window. §300.503(b) content gate + TEC §29.005(d) Spanish translation guard.",
  transfer:
    "Inter-district transfer (in/out): pending → records requested → records received → comparable services in effect → receiving ARD held → closed. 10-school-day records clock + 30-calendar-day receiving-ARD clock.",
};

export const MACHINE_LEGAL_ANCHOR: Partial<Record<MachineId, string>> = {
  "ard-lifecycle": "19 TAC §89.1050 · 34 CFR §300.321 · §300.324(a)(4)",
  discipline: "34 CFR §300.530 – §300.536",
  evaluations: "34 CFR §300.301 – §300.311",
  pwn: "34 CFR §300.503 · TEC §29.005(d)",
  transfer: "34 CFR §300.323(e)–(g) · 19 TAC §89.1050",
};

// xstate-only sub-registry for the visualization layer, which renders
// state charts via @iep/ui/viz and needs the raw xstate machine
// definition. Hand-rolled machines aren't chartable today and are
// absent from this map.
export const XSTATE_MACHINE_BY_ID: Partial<Record<MachineId, AnyStateMachine>> = {
  "ard-lifecycle": ardLifecycleMachine,
};
