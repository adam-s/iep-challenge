"use client";

// Reference column — right half of the dev panel. Surfaces Texas SPED
// Support definitions for whatever the user is currently focused on.
// Reads from CaptureView only — no actions.

import { InfoPanel } from "./info-panel";
import type { CaptureView } from "@/components/capture/use-capture-view";
import { DEBUG } from "@/lib/debug";

export function ReferenceColumn({ view }: { view: CaptureView }) {
  DEBUG("reference.render", () => ({
    step: view.step,
    promptLevel: view.promptLevel,
    texasFilter: view.texasFilter,
    selectedGoalId: view.selectedGoal?.id ?? null,
    effectiveMeasurementType: view.effectiveMeasurementType,
  }));
  return (
    <div className="space-y-4" data-section="reference">
      <header>
        <h2 className="text-sm font-semibold">Reference</h2>
        <p className="text-xs text-muted-foreground">
          Texas SPED Support definitions for the current capture step.
        </p>
      </header>
      <InfoPanel
        step={view.step}
        selectedGoal={view.selectedGoal}
        selectedPromptLevel={view.promptLevel}
        texasFilter={view.texasFilter}
        effectiveMeasurementType={view.effectiveMeasurementType}
        effectiveMeasurementSource={view.effectiveMeasurementSource}
      />
    </div>
  );
}
