// Typed step-machine for the capture flow. Lightweight nav foundation per
// the Stage 2 plan: presentation stays stacked-vertical, but the *state*
// is now step-aware and replayable so a future swipeable card-stack is a
// presentation change, not a re-architecture.
//
// Steps are linear: student → goal → prompt → result → review.
// `next` advances if the current step's required value is set.
// `back` returns to the previous step.
// `reset` clears prompt + result but keeps the selected student (the common
// case is logging multiple goals for one student in a row).
//
// Note: this reducer owns the step pointer + the in-flight selection. The
// fetched lists (students, goals, history) and the saving/error flags live
// in the page component as ordinary useState so they don't pollute the
// reducer with async-shaped concerns.

import { defaultResultFor, type ResultInputState } from "./types";
import type { PromptLevel } from "@/lib/measurement";
import type { Goal } from "./types";

export type CaptureStep = "student" | "goal" | "prompt" | "result" | "review";

export const STEP_ORDER: readonly CaptureStep[] = [
  "student",
  "goal",
  "prompt",
  "result",
  "review",
] as const;

export type CaptureState = {
  step: CaptureStep;
  studentId: string | null;
  goalId: string | null;
  promptLevel: PromptLevel;
  result: ResultInputState | null;
  // Optional drawer / sub-surface payloads:
  abc: {
    antecedent: string;
    behavior: string;
    consequence: string;
    effect: string;
  } | null;
  behaviorFunction: string;
  setting: string;
};

export const initialCaptureState: CaptureState = {
  step: "student",
  studentId: null,
  goalId: null,
  promptLevel: "independent",
  result: null,
  abc: null,
  behaviorFunction: "",
  setting: "",
};

export type CaptureAction =
  | { type: "pick_student"; studentId: string }
  | { type: "pick_goal"; goalId: string; goal: Goal | undefined }
  | { type: "set_prompt"; promptLevel: PromptLevel }
  | { type: "set_result"; result: ResultInputState }
  | { type: "set_setting"; setting: string }
  | { type: "set_abc"; abc: CaptureState["abc"] }
  | { type: "set_behavior_function"; behaviorFunction: string }
  | { type: "go_to"; step: CaptureStep }
  | { type: "next" }
  | { type: "back" }
  | { type: "reset_after_save" };

function nextStep(s: CaptureStep): CaptureStep {
  const i = STEP_ORDER.indexOf(s);
  return i < STEP_ORDER.length - 1 ? STEP_ORDER[i + 1] : s;
}

function prevStep(s: CaptureStep): CaptureStep {
  const i = STEP_ORDER.indexOf(s);
  return i > 0 ? STEP_ORDER[i - 1] : s;
}

function canAdvance(state: CaptureState): boolean {
  switch (state.step) {
    case "student":
      return !!state.studentId;
    case "goal":
      return !!state.goalId;
    case "prompt":
      return true; // always set (defaults to independent)
    case "result":
      return state.result !== null;
    case "review":
      return false; // terminal until save
  }
}

export function captureReducer(
  state: CaptureState,
  action: CaptureAction,
): CaptureState {
  switch (action.type) {
    case "pick_student":
      return {
        ...state,
        studentId: action.studentId,
        // Changing student invalidates the goal-and-down chain.
        goalId: null,
        result: null,
        abc: null,
        behaviorFunction: "",
        step: "goal",
      };
    case "pick_goal": {
      const result = action.goal
        ? defaultResultFor(action.goal.measurementType)
        : null;
      // Always reset ABC + behaviorFunction on goal change. ABC describes a
      // specific event tied to a specific behavior goal; carrying it across
      // even between two behavior goals would attach one student/goal's
      // incident to another's row.
      return {
        ...state,
        goalId: action.goalId,
        result,
        abc: null,
        behaviorFunction: "",
        step: "prompt",
      };
    }
    case "set_prompt":
      return { ...state, promptLevel: action.promptLevel };
    case "set_result":
      return { ...state, result: action.result };
    case "set_setting":
      return { ...state, setting: action.setting };
    case "set_abc":
      return { ...state, abc: action.abc };
    case "set_behavior_function":
      return { ...state, behaviorFunction: action.behaviorFunction };
    case "go_to":
      return { ...state, step: action.step };
    case "next":
      return canAdvance(state)
        ? { ...state, step: nextStep(state.step) }
        : state;
    case "back":
      return { ...state, step: prevStep(state.step) };
    case "reset_after_save":
      return {
        ...initialCaptureState,
        // Keep the selected student so multi-goal logging stays fast.
        studentId: state.studentId,
        // Land back on the goal step, ready to log another goal for the same student.
        step: "goal",
      };
  }
}
