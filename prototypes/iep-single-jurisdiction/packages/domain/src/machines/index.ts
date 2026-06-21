// xstate state machines lifted from prototypes/iep-ard-lifecycle.
// Subpath-imported from @iep/domain/machines.

export * from "./ard";
export {
  type MachineId,
  MACHINE_BY_ID,
  MACHINE_LABEL,
  MACHINE_LEGAL_ANCHOR,
  MACHINE_SUMMARY,
  XSTATE_MACHINE_BY_ID,
} from "./registry";
