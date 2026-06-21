"use client";

// Inspector column — left half of the dev panel. Renders three read-only
// views of the canonical capture state so a developer can see exactly what
// a save would produce (request preview), what the user is composing
// against (selected goal), and what's already been logged (recent
// interactions tail). Reads from CaptureView only — no actions.

import { GoalContext } from "./goal-context";
import { RecentInteractions } from "./recent-interactions";
import { RequestPreview } from "./request-preview";
import type { CaptureView } from "@/components/capture/use-capture-view";
import { DEBUG } from "@/lib/debug";

export function InspectorColumn({ view }: { view: CaptureView }) {
  DEBUG("inspector.render", () => ({
    studentId: view.studentId,
    goalId: view.goalId,
    promptLevel: view.promptLevel,
    requestBodyPresent: !!view.requestBody,
    selectedGoalId: view.selectedGoal?.id ?? null,
  }));
  return (
    <div className="space-y-4" data-section="inspector">
      <header>
        <h2 className="text-sm font-semibold">Inspector</h2>
        <p className="text-xs text-muted-foreground">
          Live wire shape, selected-goal context, recent-interactions tail.
        </p>
      </header>
      <RequestPreview body={view.requestBody} />
      <GoalContext goal={view.selectedGoal} />
      <RecentInteractions
        interactions={view.historyForStudent}
        loading={view.historyLoading}
      />
    </div>
  );
}
