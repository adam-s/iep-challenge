"use client";

// useCaptureView — single source of truth for the capture page's state.
//
// Three columns (Capture, Inspector, Reference) all read from one `view`
// object so they cannot drift out of sync during updates. The hook owns:
//
//   - The capture reducer (step machine + in-progress selection).
//   - The Texas-form filter (UI preference, not part of the captured row,
//     but lives here so it's visible to all three columns).
//   - Async data fetched per-student (goals + history). Each fetch result
//     is stamped with the studentId it was fetched for; derivations only
//     surface data when stamp matches the current studentId — that's how
//     a stale fetch can never be rendered against the wrong student.
//   - Save lifecycle (saving / saveError / double-tap useRef guard).
//   - Derivations (selectedStudent, selectedGoal, effectiveMeasurementType,
//     requestBody, loading flags) memoized so children only re-render on
//     real change.
//
// What the hook does NOT own: presentation. It returns plain data; column
// components compose it.

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  type CaptureState,
  captureReducer,
  initialCaptureState,
} from "./capture-reducer";
import { DEBUG } from "@/lib/debug";
import {
  applyTexasFormFilter,
  type TexasFormFilter,
} from "./texas-form-picker";
import type {
  Goal,
  Interaction,
  ResultInputState,
  Student,
} from "./types";
import type { MeasurementType, PromptLevel } from "@/lib/measurement";

type StampedRows<T> = { studentId: string; rows: T[] } | null;

export type AbcValue = NonNullable<CaptureState["abc"]>;

export type CaptureView = {
  // Capture state (reducer-owned).
  step: CaptureState["step"];
  studentId: string | null;
  goalId: string | null;
  promptLevel: PromptLevel;
  result: ResultInputState | null;
  setting: string;
  abc: AbcValue | null;
  behaviorFunction: string;

  // UI preference (hook-owned).
  texasFilter: TexasFormFilter;

  // Async data — `*ForStudent` is what the children should render; loading
  // means we have a studentId but no fetch result for it yet.
  students: Student[];
  goalsForStudent: Goal[];
  goalsForFilter: Goal[];
  historyForStudent: Interaction[];
  goalsLoading: boolean;
  historyLoading: boolean;

  // Derivations.
  selectedStudent: Student | null;
  selectedGoal: Goal | null;
  effectiveMeasurementType: MeasurementType | null;
  // Which signal produced effectiveMeasurementType — needed by the
  // Reference column so its lead/heading text matches what's highlighted.
  effectiveMeasurementSource: "goal" | "filter" | null;
  requestBody: Record<string, unknown> | null;

  // Save lifecycle.
  saving: boolean;
  saveError: string | null;
  canSave: boolean;
};

export type CaptureActions = {
  pickStudent: (studentId: string) => void;
  pickGoal: (goalId: string) => void;
  setPromptLevel: (level: PromptLevel) => void;
  setResult: (result: ResultInputState) => void;
  setSetting: (setting: string) => void;
  setAbc: (abc: AbcValue | null) => void;
  setBehaviorFunction: (s: string) => void;
  setTexasFilter: (filter: TexasFormFilter) => void;
  save: () => Promise<void>;
};

export function useCaptureView(): {
  view: CaptureView;
  actions: CaptureActions;
} {
  const [state, dispatch] = useReducer(captureReducer, initialCaptureState);
  const [students, setStudents] = useState<Student[]>([]);
  const [goals, setGoals] = useState<StampedRows<Goal>>(null);
  const [history, setHistory] = useState<StampedRows<Interaction>>(null);
  const [texasFilter, setTexasFilter] = useState<TexasFormFilter>({
    kind: "all",
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Tracks which signal the user most-recently aimed at the Reference
  // column: their goal pick or the Texas-form filter. Most-recent click
  // wins, so when the user clicks a filter tile, the Reference highlight
  // moves there even if a goal of a different type is still selected.
  // Switching student resets to "goal" because the auto-picked first goal
  // is the next thing that should drive Reference.
  const [referenceFocus, setReferenceFocus] = useState<"goal" | "filter">(
    "goal",
  );

  // Fetch caseload once.
  useEffect(() => {
    void fetch("/api/students")
      .then((r) => r.json())
      .then((d: { students: Student[] }) => {
        setStudents(d.students);
        const first = d.students[0];
        if (first) dispatch({ type: "pick_student", studentId: first.id });
      })
      .catch(() => {});
  }, []);

  // Fetch goals + history whenever the selected student changes. Both setters
  // stamp the result with the studentId so a stale fetch can't overwrite
  // fresh data. state.goalId is intentionally NOT a dep — its only role here
  // is the first-goal auto-pick guard, and adding it would re-fetch on every
  // goal change.
  useEffect(() => {
    const sid = state.studentId;
    if (!sid) return;
    void fetch(`/api/students/${sid}/goals`)
      .then((r) => r.json())
      .then((d: { goals: Goal[] }) => {
        setGoals({ studentId: sid, rows: d.goals });
        const first = d.goals[0];
        if (first && !state.goalId) {
          dispatch({ type: "pick_goal", goalId: first.id, goal: first });
        }
      })
      .catch(() => {});
    void fetch(`/api/interactions?studentId=${sid}&limit=20`)
      .then((r) => r.json())
      .then((d: { interactions: Interaction[] }) =>
        setHistory({ studentId: sid, rows: d.interactions }),
      )
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.studentId]);

  const goalsForStudent = useMemo<Goal[]>(
    () => (goals && goals.studentId === state.studentId ? goals.rows : []),
    [goals, state.studentId],
  );
  const goalsForFilter = useMemo(
    () => applyTexasFormFilter(goalsForStudent, texasFilter),
    [goalsForStudent, texasFilter],
  );
  const goalsLoading =
    !!state.studentId && goals?.studentId !== state.studentId;

  const historyForStudent = useMemo<Interaction[]>(
    () =>
      history && history.studentId === state.studentId ? history.rows : [],
    [history, state.studentId],
  );
  const historyLoading =
    !!state.studentId && history?.studentId !== state.studentId;

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === state.studentId) ?? null,
    [students, state.studentId],
  );
  const selectedGoal = useMemo(
    () => goalsForStudent.find((g) => g.id === state.goalId) ?? null,
    [goalsForStudent, state.goalId],
  );

  // Effective measurement type drives the Reference column's
  // MeasurementTypeInfo card. Most-recent click wins: if the user just
  // touched a Texas-form tile, the filter drives Reference even when a
  // goal of a different type is selected. Otherwise the selected goal
  // wins. Fall back to the filter when no goal is selected so Reference
  // populates as soon as the user starts exploring the picker.
  const filterMeasurementType: MeasurementType | null =
    texasFilter.kind === "measurement" ? texasFilter.measurementType : null;
  const effectiveMeasurementType: MeasurementType | null =
    referenceFocus === "filter" && filterMeasurementType
      ? filterMeasurementType
      : selectedGoal
        ? selectedGoal.measurementType
        : filterMeasurementType;
  const effectiveMeasurementSource: "goal" | "filter" | null =
    !effectiveMeasurementType
      ? null
      : referenceFocus === "filter" && filterMeasurementType
        ? "filter"
        : selectedGoal
          ? "goal"
          : "filter";

  const requestBody = useMemo(() => {
    if (!state.studentId || !state.goalId || !state.result) return null;
    const meta: Record<string, unknown> = {};
    // ABC is all-or-nothing: only attach when every column is non-empty.
    if (
      state.abc &&
      state.abc.antecedent.trim() &&
      state.abc.behavior.trim() &&
      state.abc.consequence.trim() &&
      state.abc.effect.trim()
    ) {
      meta.abc = {
        antecedent: state.abc.antecedent.trim(),
        behavior: state.abc.behavior.trim(),
        consequence: state.abc.consequence.trim(),
        effect: state.abc.effect.trim(),
      };
    }
    if (state.behaviorFunction.trim())
      meta.behaviorFunction = state.behaviorFunction.trim();
    if (state.result.kind === "interval") {
      meta.intervalRecording = {
        method: state.result.method,
        intervalCount: state.result.cells.length,
        observationLengthMin: state.result.observationLengthMin,
        cells: state.result.cells,
      };
    }
    // Pipe optional per-detail arrays through to interactions.metadata so
    // they land in the printed Texas form's per-cell content. The server's
    // Zod schema accepts these keys today; the capture UI only populates
    // them when the teacher opens the detail surface for that goal type.
    if (
      (state.result.kind === "trial" || state.result.kind === "percent") &&
      state.result.trials &&
      state.result.trials.length > 0
    ) {
      meta.trials = state.result.trials;
    }
    if (
      state.result.kind === "rubric" &&
      state.result.steps &&
      state.result.steps.some((s) => s.name.trim().length > 0)
    ) {
      // Drop blank step rows (teachers add filler rows then leave some empty).
      meta.steps = state.result.steps
        .filter((s) => s.name.trim().length > 0)
        .map((s) => ({ name: s.name.trim(), promptLevel: s.promptLevel }));
    }
    if (
      state.result.kind === "duration" &&
      state.result.episodes &&
      state.result.episodes.length > 0
    ) {
      // Only emit episode pairs that parsed to two valid timestamps.
      const valid = state.result.episodes.filter(
        (e) => e.startedAt && e.endedAt,
      );
      if (valid.length > 0) meta.intervals = valid;
    }
    // Strip the optional detail arrays off the API result payload — the
    // server schema's measurementResultSchema doesn't allow extra fields,
    // so leaving them on would 400. The detail moves into metadata.* per
    // the conditionals above.
    const { result } = state;
    let resultForApi: Record<string, unknown>;
    if (result.kind === "trial" || result.kind === "percent") {
      resultForApi = {
        kind: result.kind,
        trialsCorrect: result.trialsCorrect,
        trialsTotal: result.trialsTotal,
      };
    } else if (result.kind === "rubric") {
      resultForApi = {
        kind: "rubric",
        level: result.level,
        max: result.max,
      };
    } else if (result.kind === "duration") {
      resultForApi = { kind: "duration", seconds: result.seconds };
    } else {
      resultForApi = result as unknown as Record<string, unknown>;
    }
    return {
      studentId: state.studentId,
      goalId: state.goalId,
      promptLevel: state.promptLevel,
      result: resultForApi,
      ...(state.setting.trim() ? { setting: state.setting.trim() } : {}),
      ...(Object.keys(meta).length ? { metadata: meta } : {}),
    };
  }, [state]);

  const canSave = !!requestBody && !saving;

  // useRef sync-guard against double-tap. setSaving(true) is queued by React;
  // until the next render the button is still enabled, and a fast double-tap
  // would otherwise fire two POSTs.
  const savingRef = useRef(false);

  const actions: CaptureActions = useMemo(
    () => ({
      pickStudent: (studentId) => {
        DEBUG("capture.click", "pickStudent", () => ({ studentId }));
        // New student → next thing that drives Reference is the auto-picked
        // first goal. Reset focus before dispatch so render order is sane.
        setReferenceFocus("goal");
        dispatch({ type: "pick_student", studentId });
      },
      pickGoal: (goalId) => {
        const goal = goalsForStudent.find((g) => g.id === goalId);
        DEBUG("capture.click", "pickGoal", () => ({
          goalId,
          found: !!goal,
          measurementType: goal?.measurementType ?? null,
        }));
        setReferenceFocus("goal");
        dispatch({ type: "pick_goal", goalId, goal });
      },
      setPromptLevel: (promptLevel) => {
        DEBUG("capture.click", "setPromptLevel", () => ({ promptLevel }));
        dispatch({ type: "set_prompt", promptLevel });
      },
      setResult: (result) => dispatch({ type: "set_result", result }),
      setSetting: (setting) => dispatch({ type: "set_setting", setting }),
      setAbc: (abc) => dispatch({ type: "set_abc", abc }),
      setBehaviorFunction: (behaviorFunction) =>
        dispatch({ type: "set_behavior_function", behaviorFunction }),
      setTexasFilter: (filter) => {
        DEBUG("capture.click", "setTexasFilter", () => ({ filter }));
        // Filter is now the freshest signal — Reference highlight moves to
        // it. Only when the user picks the "all" filter (clearing it) do we
        // hand focus back to the goal.
        setReferenceFocus(filter.kind === "all" ? "goal" : "filter");
        setTexasFilter(filter);
      },
      save: async () => {
        if (!requestBody) return;
        if (savingRef.current) return;
        savingRef.current = true;
        setSaving(true);
        setSaveError(null);
        try {
          const res = await fetch("/api/interactions", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(requestBody),
          });
          if (!res.ok) {
            const err = (await res.json().catch(() => ({}))) as {
              error?: string;
            };
            setSaveError(err.error ?? `HTTP ${res.status}`);
            return;
          }
          dispatch({ type: "reset_after_save" });
          const sid = state.studentId;
          if (sid) {
            const r = await fetch(
              `/api/interactions?studentId=${sid}&limit=20`,
            );
            const d = (await r.json()) as { interactions: Interaction[] };
            setHistory({ studentId: sid, rows: d.interactions });
          }
        } finally {
          savingRef.current = false;
          setSaving(false);
        }
      },
    }),
    [goalsForStudent, requestBody, state.studentId],
  );

  const view: CaptureView = {
    step: state.step,
    studentId: state.studentId,
    goalId: state.goalId,
    promptLevel: state.promptLevel,
    result: state.result,
    setting: state.setting,
    abc: state.abc,
    behaviorFunction: state.behaviorFunction,
    texasFilter,
    students,
    goalsForStudent,
    goalsForFilter,
    historyForStudent,
    goalsLoading,
    historyLoading,
    selectedStudent,
    selectedGoal,
    effectiveMeasurementType,
    effectiveMeasurementSource,
    requestBody,
    saving,
    saveError,
    canSave,
  };

  DEBUG("capture.view", "render", () => ({
    step: view.step,
    studentId: view.studentId,
    goalId: view.goalId,
    promptLevel: view.promptLevel,
    texasFilter: view.texasFilter,
    selectedGoalId: view.selectedGoal?.id ?? null,
    effectiveMeasurementType: view.effectiveMeasurementType,
    goalsForStudentCount: view.goalsForStudent.length,
    goalsForFilterCount: view.goalsForFilter.length,
    requestBodyPresent: !!view.requestBody,
  }));

  return { view, actions };
}
