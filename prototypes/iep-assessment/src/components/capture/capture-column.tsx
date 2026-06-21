"use client";

// Capture column — the left-side mobile-shaped capture surface. Renders
// pickers + drawers in step order. Reads from CaptureView; writes via
// CaptureActions. Has zero local state — the view + actions are the
// complete contract with the rest of the page.

import { AbcDrawer } from "./abc-drawer";
import { GoalPicker } from "./goal-picker";
import { PromptLevelPicker } from "./prompt-level-picker";
import { ResultInput } from "./result-input";
import { SettingInput } from "./setting-input";
import { StudentPicker } from "./student-picker";
import { TexasFormPicker } from "./texas-form-picker";
import type { CaptureActions, CaptureView } from "./use-capture-view";
import { cn } from "@/lib/utils";

export function CaptureColumn({
  view,
  actions,
}: {
  view: CaptureView;
  actions: CaptureActions;
}) {
  return (
    <aside
      className="flex w-[390px] flex-shrink-0 flex-col gap-4 border-r border-border bg-background p-4"
      data-section="capture"
    >
      <header>
        <h1 className="text-lg font-semibold">Capture</h1>
        <p className="text-xs text-muted-foreground">
          student → goal → prompt → result → save
        </p>
      </header>

      <StudentPicker
        students={view.students}
        selectedId={view.studentId}
        onSelect={actions.pickStudent}
      />

      <TexasFormPicker
        goals={view.goalsForStudent}
        filter={view.texasFilter}
        onChange={actions.setTexasFilter}
      />

      <GoalPicker
        goals={view.goalsForFilter}
        selectedId={view.goalId}
        onSelect={actions.pickGoal}
        loading={view.goalsLoading}
      />

      {view.selectedGoal ? (
        <PromptLevelPicker
          selected={view.promptLevel}
          onSelect={actions.setPromptLevel}
        />
      ) : null}

      {view.selectedGoal && view.result ? (
        <ResultInput result={view.result} onChange={actions.setResult} />
      ) : null}

      {view.selectedGoal ? (
        <SettingInput value={view.setting} onChange={actions.setSetting} />
      ) : null}

      {view.selectedGoal?.domain === "behavior" ? (
        <AbcDrawer
          value={view.abc}
          behaviorFunction={view.behaviorFunction}
          onChange={actions.setAbc}
          onBehaviorFunctionChange={actions.setBehaviorFunction}
        />
      ) : null}

      <button
        type="button"
        disabled={!view.canSave}
        onClick={actions.save}
        className={cn(
          "mt-auto rounded-lg px-3 py-3 text-sm font-medium transition",
          view.canSave
            ? "bg-primary text-primary-foreground hover:bg-primary/90"
            : "bg-muted text-muted-foreground",
        )}
      >
        {view.saving ? "Saving…" : "Save interaction"}
      </button>
      {view.saveError ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-xs text-destructive">
          {view.saveError}
        </div>
      ) : null}
    </aside>
  );
}
