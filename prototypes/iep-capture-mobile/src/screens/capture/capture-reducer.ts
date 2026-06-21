// Capture-screen state machine.
//
// Lifted out of CaptureScreen.tsx so opening a modal (ABC, IntervalRecorder)
// or a bottom sheet (Reference) doesn't unmount the form. The reducer mirrors
// desktop's `useCaptureView` semantics where applicable, but mobile carries
// the active goal in route params (one capture screen per goal at a time)
// rather than an in-state goal pointer.
//
// Key invariants:
//  - `result` is null until the user touches a control; an effective default
//    is computed by the screen via defaultResultFor(goal.measurementType).
//  - `switch_goal` resets result + statement-expanded but keeps prompt level,
//    setting, group size, and notes — these often carry across observations
//    of the same student.
//  - `reset_after_save` is the same as `switch_goal` for the same goal id.
//    Used by the "stay on screen after save" flow.
//
// SOURCE alignment: prototypes/iep-assessment/src/components/capture/capture-reducer.ts
// as of 2026-05-10. The desktop reducer carries a step-pointer (student → goal →
// prompt → result → review); mobile dropped the step pointer because the screen
// already presents all steps at once.

import type {
  AbcRecord,
  IntervalRecording,
  MeasurementResult,
  PromptLevel,
} from "../../lib/types";

export type CaptureState = {
  promptLevel: PromptLevel;
  result: MeasurementResult | null;
  setting: string;
  groupSize: string;
  notes: string;
  abc: AbcRecord | null;
  behaviorFunction: string;
  intervalRecording: IntervalRecording | null;
  showMore: boolean;
  statementExpanded: boolean;
};

export const INITIAL_CAPTURE_STATE: CaptureState = {
  promptLevel: "independent",
  result: null,
  setting: "",
  groupSize: "1",
  notes: "",
  abc: null,
  behaviorFunction: "",
  intervalRecording: null,
  showMore: false,
  statementExpanded: false,
};

export type CaptureAction =
  | { type: "set_prompt"; promptLevel: PromptLevel }
  | { type: "set_result"; result: MeasurementResult }
  | { type: "set_setting"; setting: string }
  | { type: "set_group_size"; groupSize: string }
  | { type: "set_notes"; notes: string }
  | { type: "set_abc"; abc: AbcRecord | null }
  | { type: "set_behavior_function"; behaviorFunction: string }
  | { type: "set_interval_recording"; intervalRecording: IntervalRecording | null; result: MeasurementResult }
  | { type: "toggle_more" }
  | { type: "toggle_statement" }
  | { type: "switch_goal" }
  | { type: "reset_after_save" };

export function captureReducer(state: CaptureState, action: CaptureAction): CaptureState {
  switch (action.type) {
    case "set_prompt":
      return { ...state, promptLevel: action.promptLevel };
    case "set_result":
      return { ...state, result: action.result };
    case "set_setting":
      return { ...state, setting: action.setting };
    case "set_group_size":
      return { ...state, groupSize: action.groupSize };
    case "set_notes":
      return { ...state, notes: action.notes };
    case "set_abc":
      return { ...state, abc: action.abc };
    case "set_behavior_function":
      return { ...state, behaviorFunction: action.behaviorFunction };
    case "set_interval_recording":
      return {
        ...state,
        intervalRecording: action.intervalRecording,
        result: action.result,
      };
    case "toggle_more":
      return { ...state, showMore: !state.showMore };
    case "toggle_statement":
      return { ...state, statementExpanded: !state.statementExpanded };
    case "switch_goal":
    case "reset_after_save":
      // Result + interval grid + ABC reset; the rest carries across.
      return {
        ...state,
        result: null,
        abc: null,
        intervalRecording: null,
        statementExpanded: false,
      };
  }
}
