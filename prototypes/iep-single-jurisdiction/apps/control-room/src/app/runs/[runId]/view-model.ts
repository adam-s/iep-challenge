import type { ExpectResult } from "../../../orchestrator/expects";
import { diffCell, type CellDiff } from "../../../orchestrator/run-diff";
import {
  normalizePersonaSnapshot,
  stepDir,
  type PersonaSnapshot,
  type RunManifest,
} from "../../../lib/wire";

// Pure assembly of the run-detail grid's view model. Extracted so the
// page is a thin React shell and the assembly logic is unit-testable.

export type CellTone = "ok" | "warn" | "empty" | "info";

// A cell's lifecycle in the grid:
//   "changed"   — derived view changed this step for this persona;
//                 full snapshot (rendered + agreement + JPG) available.
//   "no-change" — derived view matched the prior step; JPG inherited
//                 from `referencesStepIndex`. Per-persona expects still
//                 evaluate against this step's derived view.
//   "empty"     — no snapshot file on disk for this cell.
export type CellKind = "changed" | "no-change" | "empty";

export type ExpectSummary = {
  // Total expect entries for this step (across all actors).
  total: number;
  // Number passing.
  passed: number;
  // Subset for *this* persona at *this* step.
  forActor: ExpectResult[];
};

export type Cell = {
  personaLabel: string;
  stepId: string;
  stepIndex: number;
  kind: CellKind;
  // URL of the JPG to show in the thumbnail. For "changed" cells it's
  // this cell's own JPG; for "no-change" cells it's the JPG from the
  // referenced earlier step. For "empty" cells the field still holds
  // a URL string but the cell renderer never reads it.
  jpgUrl: string;
  // The persona snapshot for this cell, when present. For "no-change"
  // snapshots, agreement + rendered are absent — readers must
  // discriminate on snapshot.kind.
  snapshot?: PersonaSnapshot;
  // For "no-change" cells: the step index whose JPG / rendered view
  // is being inherited. Undefined for "changed" / "empty".
  referencesStepIndex?: number;
  // Roll-up status used to color the agreement chip. "no-change" cells
  // default to "info" — no agreement was computed, but the cell is
  // valid and the operator can still inspect derived.
  tone: CellTone;
  // Number of agreement mismatches (0 when tone === "ok" or when the
  // cell is "no-change").
  mismatchCount: number;
  // Per-cell expect summary, when the step authored expects.
  expects?: ExpectSummary;
  // ID used by the drawer's URL param: `${stepIndex}.${personaLabel}`.
  cellId: string;
  // When this view-model was built against a baseline run, the per-cell
  // diff verdict (and a pointer to the baseline cell's snapshot/expects).
  // Absent when no baseline was provided — the grid renders in plain
  // single-run mode.
  diff?: CellDiff;
};

export type GridViewModel = {
  manifest: RunManifest;
  personaLabels: string[];          // rows, in cast order
  stepIds: string[];                // columns, in step order
  cells: Cell[][];                  // cells[row][col]
  // Lookup map: cellId → Cell. The drawer reads this to render the
  // selected cell's snapshot without re-walking the grid.
  cellById: Map<string, Cell>;
  // When a baseline run was supplied at build time, this carries its
  // runId so the dashboard can label the diff view ("vs <baselineRunId>").
  baselineRunId?: string;
};

export type GridInput = {
  manifest: RunManifest;
  // Pre-loaded per-(step, persona) snapshot map. The page does the disk
  // reads; the view-model just stitches the result. Keyed by
  // `${stepIndex}:${personaLabel}`. Values may be raw on-disk shapes
  // (legacy, pre-Phase-1B) — pass through normalizePersonaSnapshot
  // before reading discriminated fields.
  snapshots: Map<string, PersonaSnapshot | null>;
  // Pre-loaded per-step expect results (keyed by stepIndex). Missing
  // entries mean the step authored no expects.
  expectsByStep?: Map<number, ExpectResult[]>;
  jpgUrlFor: (stepIndex: number, stepId: string, label: string) => string;
  // Optional baseline run for regression-style diffing. When provided,
  // every cell gets a `diff` computed against the baseline's same
  // (stepIndex, personaLabel). Baseline cells with different stepIds
  // or cast members are treated as "lifecycle" diffs (one side absent).
  baseline?: {
    runId: string;
    snapshots: Map<string, PersonaSnapshot | null>;
    expectsByStep: Map<number, ExpectResult[]>;
  };
};

export function buildGridViewModel(input: GridInput): GridViewModel {
  const { manifest, snapshots, expectsByStep, jpgUrlFor, baseline } = input;
  const cells: Cell[][] = manifest.cast.map((personaLabel) =>
    manifest.stepIds.map((stepId, stepIndex) => {
      const key = `${stepIndex}:${personaLabel}`;
      const raw = snapshots.get(key);
      const snapshot = raw ? normalizePersonaSnapshot(raw) : undefined;

      const stepExpects = expectsByStep?.get(stepIndex) ?? [];
      const forActor = stepExpects.filter((r) => r.actor === personaLabel);
      const expects: ExpectSummary | undefined =
        stepExpects.length > 0
          ? {
              total: stepExpects.length,
              passed: stepExpects.filter((r) => r.passed).length,
              forActor,
            }
          : undefined;
      const expectFailedForActor = forActor.some((r) => !r.passed);

      const cellId = `${stepIndex}.${personaLabel}`;

      // When a baseline is supplied, compute the cell-level diff vs.
      // the same (stepIndex, personaLabel). Cells whose persona/step
      // aren't present in baseline come back with reason "lifecycle".
      const diff: CellDiff | undefined = baseline
        ? diffCell({
            current: raw,
            baseline: baseline.snapshots.get(key) ?? null,
            personaLabel,
            currentExpectsForActor: forActor,
            baselineExpectsForActor: (
              baseline.expectsByStep.get(stepIndex) ?? []
            ).filter((r) => r.actor === personaLabel),
          })
        : undefined;

      if (!snapshot) {
        return {
          personaLabel,
          stepId,
          stepIndex,
          kind: "empty" as const,
          jpgUrl: jpgUrlFor(stepIndex, stepId, personaLabel),
          snapshot: undefined,
          tone: "empty" as const,
          mismatchCount: 0,
          expects,
          cellId,
          diff,
        };
      }

      if (snapshot.kind === "no-change") {
        // No render this step; reference the prior changed step's JPG.
        // Per-persona expects can still fail (tone = warn) because they
        // evaluate against derived.
        const refStepIndex = snapshot.referencesStepIndex;
        const refStepId = manifest.stepIds[refStepIndex] ?? stepId;
        return {
          personaLabel,
          stepId,
          stepIndex,
          kind: "no-change" as const,
          jpgUrl: jpgUrlFor(refStepIndex, refStepId, personaLabel),
          snapshot,
          referencesStepIndex: refStepIndex,
          tone: expectFailedForActor ? "warn" : "info",
          mismatchCount: 0,
          expects,
          cellId,
          diff,
        };
      }

      // Changed: agreement was computed this step.
      const mismatches = snapshot.agreement.mismatches;
      const blockingMismatches = mismatches.filter(
        (m) => m.kind !== "focus-mode-absence",
      );
      const tone: CellTone =
        blockingMismatches.length > 0 || expectFailedForActor
          ? "warn"
          : mismatches.length > 0
            ? "info"
            : "ok";
      return {
        personaLabel,
        stepId,
        stepIndex,
        kind: "changed" as const,
        jpgUrl: jpgUrlFor(stepIndex, stepId, personaLabel),
        snapshot,
        tone,
        mismatchCount: mismatches.length,
        expects,
        cellId,
        diff,
      };
    }),
  );

  const cellById = new Map<string, Cell>();
  for (const row of cells) for (const cell of row) cellById.set(cell.cellId, cell);

  return {
    manifest,
    personaLabels: manifest.cast,
    stepIds: manifest.stepIds,
    cells,
    cellById,
    baselineRunId: baseline?.runId,
  };
}

// JPG URL builder used by the page. Goes through a Next.js route handler
// (/api/jpg/...) so the browser doesn't see file:// paths.
export function jpgUrlBuilder(workflowId: string, runId: string) {
  return (stepIndex: number, stepId: string, label: string): string => {
    const folder = stepDir(stepIndex, stepId);
    return `/api/jpg/${encodeURIComponent(workflowId)}/${encodeURIComponent(runId)}/${encodeURIComponent(folder)}/${encodeURIComponent(label)}.jpg`;
  };
}
