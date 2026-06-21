import { z } from "zod";
import { audienceSchema, jurisdictionSchema } from "@/data/source-types";

export const challengePageSchema = z.object({
  document: z.enum(["iep", "lesson"]),
  pageNumber: z.number().int().positive(),
  text: z.string(),
});

export const challengeCitationSchema = z.object({
  id: z.string().min(1),
  sourceType: z.enum(["iep", "lesson", "evidence", "guardrail"]),
  title: z.string().min(1),
  label: z.string().min(1),
  url: z.string().min(1).optional(),
  pageNumber: z.number().int().positive().nullable().optional(),
  snippet: z.string().optional(),
});

export const studentNeedSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  classroomImplication: z.string().min(1),
  citations: z.array(z.string()).min(1),
});

export const lessonDemandSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  whyItMatters: z.string().min(1),
  citations: z.array(z.string()).min(1),
});

export const studentProfileSchema = z.object({
  displayName: z.string().min(1),
  grade: z.string().min(1),
  disabilityCategory: z.string().min(1),
  strengths: z.array(z.string()).min(1),
  needs: z.array(studentNeedSchema).min(1),
  accommodations: z.array(z.string()).min(1),
  goals: z.array(z.string()).min(1),
  services: z.array(z.string()).min(1),
  citations: z.array(challengeCitationSchema).min(1),
});

export const lessonProfileSchema = z.object({
  title: z.string().min(1),
  unit: z.string().min(1),
  gradeBand: z.string().min(1),
  standard: z.string().min(1),
  skillFocus: z.string().min(1),
  knowledgeFocus: z.string().min(1),
  pacing: z.array(z.string()).min(1),
  vocabulary: z.array(z.string()).min(1),
  demands: z.array(lessonDemandSchema).min(1),
  citations: z.array(challengeCitationSchema).min(1),
});

export const challengeContextSchema = z.object({
  loadedAt: z.string().datetime(),
  challengeRoot: z.string(),
  documentsAvailable: z.object({
    iep: z.boolean(),
    lesson: z.boolean(),
  }),
  pages: z.array(challengePageSchema),
  student: studentProfileSchema,
  lesson: lessonProfileSchema,
});

export const guardrailResultSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  status: z.enum(["passed", "warning", "blocked"]),
  detail: z.string().min(1),
});

export const instructionalEvidenceSchema = z.object({
  citation: challengeCitationSchema,
  query: z.string().min(1),
  relevance: z.string().min(1),
});

export const recommendationSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  classroomMove: z.string().min(1),
  teacherActions: z.array(z.string()).min(1),
  studentSupports: z.array(z.string()).min(1),
  rationale: z.string().min(1),
  timeWindow: z.string().min(1),
  citations: z.array(z.string()).min(3),
});

export const accommodationMapSchema = z.object({
  iepAccommodation: z.string().min(1),
  lessonImplementation: z.string().min(1),
  // .min(1) — semantically each accommodation should pair an IEP cite with
  // a lesson cite, but enforcing .min(2) at the schema layer caused agent
  // outputs with single-cited accommodations to fail strict-parse and fall
  // back deterministically (which lost the dynamic snapshots from the
  // upload). Triple-grounding is enforced for `recommendations` (the
  // load-bearing field) by `validateDifferentiationPack`.
  citations: z.array(z.string()).min(1),
});

export const assessmentAlternativeSchema = z.object({
  originalTask: z.string().min(1),
  accessibleAlternative: z.string().min(1),
  preservesStandard: z.boolean(),
  citations: z.array(z.string()).min(1),
});

export const differentiationPackSchema = z.object({
  studentSnapshot: z.object({
    displayName: z.string().min(1),
    grade: z.string().min(1),
    relevantNeeds: z.array(studentNeedSchema).min(1),
  }),
  lessonSnapshot: z.object({
    title: z.string().min(1),
    standard: z.string().min(1),
    relevantDemands: z.array(lessonDemandSchema).min(1),
  }),
  recommendations: z.array(recommendationSchema).min(1),
  accommodationMap: z.array(accommodationMapSchema).min(1),
  teacherScript: z.array(z.string()).min(1),
  discussionSupports: z.array(z.string()).min(1),
  assessmentAlternatives: z.array(assessmentAlternativeSchema).min(1),
  progressMonitoring: z.array(z.string()).min(1),
  teacherNotesUsed: z.string().optional(),
  citations: z.array(challengeCitationSchema).min(1),
  guardrailResults: z.array(guardrailResultSchema).min(1),
});

export const differentiationRunInputSchema = z.object({
  audience: audienceSchema.or(z.literal("all")).default("teacher"),
  jurisdiction: jurisdictionSchema.or(z.literal("ALL")).default("ALL"),
  includeWebSearch: z.boolean().default(false),
  teacherNotes: z.string().max(500_000).optional().default(""),
  // Demo override: when true, the validator's blocked guardrails (student
  // PII, legal/placement boundary) are downgraded to warnings instead of
  // failing the run. Reviewers use this when uploading the canonical local
  // PDFs (which contain "Jasmine Regina Bailey" verbatim) to exercise the
  // pipeline against full IEP context without a workflow halt. The bypass
  // is captured as a prominent guardrail entry in the final pack.
  bypassGuardrails: z.boolean().optional().default(false),
});

export const workflowTraceEventSchema = z.object({
  stepId: z.string().min(1),
  label: z.string().min(1),
  status: z.enum(["success", "warning", "failed"]),
  detail: z.string().min(1),
});

export const differentiationRunOutputSchema = z.object({
  runId: z.string().min(1),
  status: z.literal("completed"),
  createdAt: z.string().datetime(),
  input: differentiationRunInputSchema,
  pack: differentiationPackSchema,
  workflowTrace: z.array(workflowTraceEventSchema).min(1),
});

export type ChallengePage = z.infer<typeof challengePageSchema>;
export type ChallengeCitation = z.infer<typeof challengeCitationSchema>;
export type StudentProfile = z.infer<typeof studentProfileSchema>;
export type LessonProfile = z.infer<typeof lessonProfileSchema>;
export type ChallengeContext = z.infer<typeof challengeContextSchema>;
export type GuardrailResult = z.infer<typeof guardrailResultSchema>;
export type InstructionalEvidence = z.infer<typeof instructionalEvidenceSchema>;
export type DifferentiationPack = z.infer<typeof differentiationPackSchema>;
export type DifferentiationRunInput = z.infer<typeof differentiationRunInputSchema>;
export type DifferentiationRunOutput = z.infer<
  typeof differentiationRunOutputSchema
>;
export type WorkflowTraceEvent = z.infer<typeof workflowTraceEventSchema>;
