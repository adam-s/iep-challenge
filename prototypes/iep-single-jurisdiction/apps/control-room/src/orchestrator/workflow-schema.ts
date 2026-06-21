import { ACTS } from "@iep/domain/acts";
import { z } from "zod";
import { PERSONA_LABELS, type PersonaLabel } from "./personas";

// The canonical act-name vocabulary lives in @iep/domain/acts. Pinning
// workflow JSON's act.name to this set means a typo here is caught at
// parseWorkflow time rather than as a generic "data-act selector
// timeout" 30 seconds into the run. Same hardening as
// personaLabelSchema below.
const ACT_NAMES = Object.keys(ACTS) as unknown as readonly [
  string,
  ...string[],
];

// Zod schema for workflow JSON. Validated at load time so a typo in
// evaluation-pipeline.json fails fast with a structured error, not a
// runtime mystery.
//
// Minimum DSL: three step kinds — snapshot, navigate, act. Re-introduce
// barrier / wait / assert-only / expect / output / choice when a real
// workflow demands one.

// Constrained to the known persona labels in personas.ts. A typo like
// "case-manager" used to land at resolvePersonas with a "not seeded" error
// — surfaced late, after the orchestrator had already booted admin+case
// and recreated the DB. Failing at parseWorkflow keeps the diagnostic
// close to the source.
const personaLabelSchema = z.enum(
  PERSONA_LABELS as readonly [PersonaLabel, ...PersonaLabel[]],
);

// Action reference: name + optional intent + optional subject. The engine
// resolves to a Playwright locator via data-act / data-intent / data-subject.
// `name` is constrained to keys of @iep/domain/acts.ACTS — a typo like
// "reed.capture" (vs canonical "evaluation.record-reed") fails at
// parseWorkflow, not after the harness has booted apps/web.
const actionRefSchema = z.object({
  name: z.enum(ACT_NAMES),
  intent: z.string().optional(),
  subject: z.string().optional(),
});

// Optional form-fill map applied before the act-button click. Keys are
// `name` attributes on the form's inputs; values are typed (or selected)
// before the click. Required for create flows where the act has
// prerequisite fields.
const valuesSchema = z.record(z.string().min(1), z.string());

// Per-step expectation: a mechanical assertion against an observer's
// captured rendered.queueItems / rendered.badges for that step.
//   queue.contains / queue.absent — primary-state queueKind on a row.
//   badge.contains / badge.absent — sub-state marker (REED captured,
//     attendees signed, etc.) on a row whose primary state didn't move.
// Lets a journey encode its acceptance criteria so the integrity bar is
// verified without the agent eyeballing the grid.
const expectEntrySchema = z.discriminatedUnion("kind", [
  z.object({
    actor: personaLabelSchema,
    kind: z.literal("queue.contains"),
    queueKind: z.string().min(1),
  }),
  z.object({
    actor: personaLabelSchema,
    kind: z.literal("queue.absent"),
    queueKind: z.string().min(1),
  }),
  z.object({
    actor: personaLabelSchema,
    kind: z.literal("badge.contains"),
    badgeKind: z.string().min(1),
  }),
  z.object({
    actor: personaLabelSchema,
    kind: z.literal("badge.absent"),
    badgeKind: z.string().min(1),
  }),
  // audit.contains / audit.absent — assertion against derived.auditSlice
  // by action verb. Auditor + administrator personas get an auditSlice
  // populated by derive.ts; other actors evaluate against an empty
  // slice, so audit.contains for those will always fail. The journey
  // loop uses this to verify "action X emitted an audit row that
  // reached the auditor's feed."
  z.object({
    actor: personaLabelSchema,
    kind: z.literal("audit.contains"),
    auditVerb: z.string().min(1),
  }),
  z.object({
    actor: personaLabelSchema,
    kind: z.literal("audit.absent"),
    auditVerb: z.string().min(1),
  }),
]);

const actStepSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("act"),
  actor: personaLabelSchema,
  act: actionRefSchema,
  values: valuesSchema.optional(),
  expect: z.array(expectEntrySchema).optional(),
});

const snapshotStepSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("snapshot"),
  expect: z.array(expectEntrySchema).optional(),
});

const navigateStepSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("navigate"),
  actor: personaLabelSchema,
  // Absolute path within the actor's app (e.g. "/case-manager/evaluations").
  // Pre-validated so a typo'd path fails the workflow load, not the run.
  path: z.string().regex(/^\/[A-Za-z0-9/_\-?=&[\]]*$/),
  expect: z.array(expectEntrySchema).optional(),
});

export const stepSchema = z.discriminatedUnion("kind", [
  actStepSchema,
  snapshotStepSchema,
  navigateStepSchema,
]);

export const workflowSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/),
  title: z.string().min(1),
  cast: z.array(personaLabelSchema).min(1),
  seed: z.string().min(1), // fixture name
  steps: z.array(stepSchema).min(1),
});

export type Workflow = z.infer<typeof workflowSchema>;
export type Step = z.infer<typeof stepSchema>;
export type ActStep = z.infer<typeof actStepSchema>;
export type SnapshotStep = z.infer<typeof snapshotStepSchema>;
export type NavigateStep = z.infer<typeof navigateStepSchema>;
export type ActionRef = z.infer<typeof actionRefSchema>;
export type ExpectEntry = z.infer<typeof expectEntrySchema>;

export function parseWorkflow(json: unknown): Workflow {
  return workflowSchema.parse(json);
}
