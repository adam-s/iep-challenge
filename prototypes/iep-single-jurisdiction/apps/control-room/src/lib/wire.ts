// Wire types shared between the orchestrator (writer) and the dashboard
// (reader). Authoritative shapes are produced by:
//   src/orchestrator/derive.ts      (DerivedView)
//   src/orchestrator/render.ts      (RenderedView)
//   src/orchestrator/agreement.ts   (AgreementResult)
//   src/orchestrator/snapshotter.ts (PersonaSnapshot)
//   src/orchestrator/store.ts       (RunManifest, stepDir folder shape)
//
// The dashboard reads these from disk (no HTTP). This file is the one
// place the on-disk shape is documented for the reader side; it must
// agree with the writer-side types byte-for-byte.

export type QueueItem = {
  queueKind: string;
  subjectId: string;
  label: string;
};

export type BadgeItem = {
  badgeKind: string;
  subjectId: string;
};

export type DerivedView = {
  queue: QueueItem[];
  badges: BadgeItem[];
  visibleStudents: { id: string; name: string }[];
  auditSlice: Array<{ kind: string; subjectId: string; occurredAt: string }>;
  decisionsAvailable: Array<{ kind: string; subjectId: string }>;
};

export type RenderedQueueItem = {
  queueKind: string;
  subjectId: string;
};

export type RenderedAction = {
  act: string;
  intent: string | null;
  subjectId: string | null;
};

export type RenderedView = {
  url: string;
  pageTitle: string;
  visibleHeadings: string[];
  queueItems: RenderedQueueItem[];
  actions: RenderedAction[];
  consoleErrors: string[];
};

export type AgreementMismatch =
  | { kind: "queue-missing-in-rendered"; queueKind: string; subjectId: string }
  | { kind: "queue-extra-in-rendered"; queueKind: string; subjectId: string }
  | { kind: "badge-missing-in-rendered"; badgeKind: string; subjectId: string }
  | { kind: "badge-extra-in-rendered"; badgeKind: string; subjectId: string }
  | { kind: "focus-mode-absence"; queueKind: string; subjectId: string }
  | { kind: "console-error"; message: string };

export type AgreementResult = {
  ok: boolean;
  mismatches: AgreementMismatch[];
};

// PersonaSnapshot is a discriminated union of two shapes:
//
//   kind: "changed"   — full capture, including rendered + agreement
//                       + JPG file written alongside the JSON sidecar
//   kind: "no-change" — derived hash matched the prior step for this
//                       persona; render skipped, JPG not written.
//                       The cell in the dashboard falls back to the
//                       JPG from `referencesStepIndex` for visual
//                       reference.
//
// This is the on-disk shape v2. Run directories produced before the
// 2026-05 collapse may carry an `app: "admin" | "case"` field; the
// reader code (view-model.ts) silently ignores unknown fields.

export type PersonaSnapshotChanged = {
  kind: "changed";
  label: string;
  personId: string;
  displayName: string;
  url: string;
  viewport: { w: number; h: number };
  derived: DerivedView;
  derivedHash: string;
  rendered: RenderedView;
  agreement: AgreementResult;
  // Main-frame navigations the persona's primary page experienced
  // between the prior snapshot and this one.
  navigatedTo: Array<{ url: string; timestamp: string }>;
};

export type PersonaSnapshotNoChange = {
  kind: "no-change";
  label: string;
  personId: string;
  displayName: string;
  // Derived is still captured + persisted so per-persona expects can
  // run against this step's data even though no JPG was written.
  derived: DerivedView;
  derivedHash: string;
  // The step whose JPG + rendered view should be used for visual
  // reference. The dashboard renders a "→ same as step T" indicator
  // and points the thumbnail at this earlier step.
  referencesStepIndex: number;
  // Navigations the persona's page experienced this step even though
  // their derived view didn't change. Useful for catching unwanted
  // redirects / re-renders.
  navigatedTo: Array<{ url: string; timestamp: string }>;
};

export type PersonaSnapshot = PersonaSnapshotChanged | PersonaSnapshotNoChange;

// Legacy compatibility: snapshots produced before Phase 1B do not have
// a `kind` field. Readers (view-model, expects evaluator) should treat
// those as `kind: "changed"`. Helper that coerces an unknown to a
// PersonaSnapshot so call sites don't repeat the discriminant check.
export function normalizePersonaSnapshot(raw: unknown): PersonaSnapshot {
  if (raw === null || typeof raw !== "object") {
    throw new Error("normalizePersonaSnapshot: snapshot is not an object");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.kind === "no-change") return obj as unknown as PersonaSnapshotNoChange;
  // Legacy snapshots had no `kind`; everything was a full capture.
  // Stamp the discriminant so downstream code can rely on it.
  if (obj.kind === undefined) {
    return { ...obj, kind: "changed" } as unknown as PersonaSnapshotChanged;
  }
  return obj as unknown as PersonaSnapshotChanged;
}

export type RunManifest = {
  workflowId: string;
  runId: string;
  fixture: string;
  cast: string[];
  stepIds: string[];
  startedAt: string;
  completedAt?: string;
};

// Workflow JSON — only the three step kinds the minimum engine supports.
// Re-introduce barrier / wait / assert-only / expect / output / choice
// when a real workflow demands one (per architecture doc §3).
export type WorkflowStep =
  | { id: string; kind: "snapshot" }
  | { id: string; kind: "navigate"; actor: string; path: string }
  | {
      id: string;
      kind: "act";
      actor: string;
      act: { name: string; intent?: string; subject?: string };
    };

export type Workflow = {
  id: string;
  title: string;
  cast: string[];
  seed: string;
  steps: WorkflowStep[];
};

// Step folder name on disk: stepIndex zero-padded to 4 digits, dash,
// stepId. Example: stepIndex=0, stepId="00-baseline" → "0000-00-baseline".
// store.ts and the dashboard's grid both reconstruct this independently;
// they must agree.
export function stepDir(stepIndex: number, stepId: string): string {
  return `${String(stepIndex).padStart(4, "0")}-${stepId}`;
}
