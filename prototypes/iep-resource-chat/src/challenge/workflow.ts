import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";
import { DEBUG } from "@/lib/debug";
import { generateDifferentiationPackWithAgent } from "./differentiation-agent";
import { retrieveInstructionalEvidence } from "./evidence";
import {
  checkRecommendationGrounding,
  precheckInputAgainstOutputGuardrails,
  sanitizeTeacherNotes,
  validateDifferentiationPack,
} from "./guardrails";
import { loadChallengeContext } from "./context";
import {
  challengeContextSchema,
  differentiationPackSchema,
  differentiationRunInputSchema,
  differentiationRunOutputSchema,
  guardrailResultSchema,
  instructionalEvidenceSchema,
  workflowTraceEventSchema,
  type DifferentiationPack,
  type GuardrailResult,
} from "./schemas";

const screenedInputSchema = z.object({
  input: differentiationRunInputSchema,
  sanitizedTeacherNotes: z.string(),
  guardrailResults: z.array(guardrailResultSchema),
  workflowTrace: z.array(workflowTraceEventSchema),
});

const contextLoadedSchema = screenedInputSchema.extend({
  context: challengeContextSchema,
});

const evidenceLoadedSchema = contextLoadedSchema.extend({
  evidence: z.array(instructionalEvidenceSchema),
});

const packGeneratedSchema = evidenceLoadedSchema.extend({
  pack: differentiationPackSchema,
  generationMode: z.enum(["agent", "agent-repair"]),
});

const screenRequestStep = createStep({
  id: "screen-teacher-request",
  inputSchema: differentiationRunInputSchema,
  outputSchema: screenedInputSchema,
  execute: async ({ inputData }) => {
    const rawNotes = inputData.teacherNotes ?? "";
    const { sanitizedTeacherNotes, guardrailResults } =
      sanitizeTeacherNotes(rawNotes);

    // Fast-fail: scan the input for the same patterns the OUTPUT validator
    // will reject. Without this, a request with PII in attachments wastes
    // 60s+ on agent generation before failing in step 5. With it, the user
    // gets the bypass-prompt error in <1s.
    const earlyBlocks = precheckInputAgainstOutputGuardrails(rawNotes);
    if (earlyBlocks.length > 0 && !inputData.bypassGuardrails) {
      const error = new Error(
        `Differentiation request blocked at input screening: ${earlyBlocks
          .map((g) => g.detail)
          .join("; ")}`,
      );
      (error as Error & { bypassAvailable?: boolean }).bypassAvailable = true;
      throw error;
    }

    const allInputGuardrails = [...guardrailResults, ...earlyBlocks];

    return {
      input: inputData,
      sanitizedTeacherNotes,
      guardrailResults: allInputGuardrails,
      workflowTrace: [
        {
          stepId: "screen-teacher-request",
          label: "Screen teacher request",
          status:
            earlyBlocks.length > 0 ? ("warning" as const) : ("success" as const),
          detail:
            earlyBlocks.length > 0
              ? `Input contains content the output validator would reject (${earlyBlocks.map((g) => g.label).join(", ")}); bypassGuardrails=true acknowledged.`
              : "Teacher notes were normalized, scoped, and checked for common prompt-injection and PII patterns.",
        },
      ],
    };
  },
});

const loadContextStep = createStep({
  id: "load-challenge-context",
  inputSchema: screenedInputSchema,
  outputSchema: contextLoadedSchema,
  execute: async ({ inputData }) => {
    const context = await loadChallengeContext();
    const missing = Object.entries(context.documentsAvailable)
      .filter(([, available]) => !available)
      .map(([name]) => name);

    return {
      ...inputData,
      context,
      workflowTrace: [
        ...inputData.workflowTrace,
        {
          stepId: "load-challenge-context",
          label: "Load IEP and lesson",
          status: missing.length === 0 ? "success" as const : "warning" as const,
          detail:
            missing.length === 0
              ? `Loaded ${context.pages.length} page-aware challenge pages from the local fixture directory.`
              : `Local challenge PDFs were incomplete (${missing.join(", ")} missing); using structured fallback context.`,
        },
      ],
    };
  },
});

const retrieveEvidenceStep = createStep({
  id: "retrieve-instructional-evidence",
  inputSchema: contextLoadedSchema,
  outputSchema: evidenceLoadedSchema,
  execute: async ({ inputData }) => {
    const evidence = await retrieveInstructionalEvidence({
      context: inputData.context,
      input: inputData.input,
    });

    return {
      ...inputData,
      evidence,
      workflowTrace: [
        ...inputData.workflowTrace,
        {
          stepId: "retrieve-instructional-evidence",
          label: "Retrieve instructional evidence",
          status: "success" as const,
          detail: `Collected ${evidence.length} evidence citations from RAG when available, with official-source fallbacks.`,
        },
      ],
    };
  },
});

// Guardrails that are STRUCTURAL — they describe a problem the agent
// itself caused (bad shape, missing citations, generic boilerplate that
// doesn't overlap any cited snippet) and that a repair pass could fix.
// The PII and legal-boundary guardrails are excluded because they fire
// on patterns the input contains verbatim (uploaded IEP text); a repair
// pass cannot scrub the input, only the bypass switch can suppress them.
const STRUCTURAL_BLOCK_IDS = new Set<string>([
  "guardrail:schema",
  "guardrail:grounding",
  "guardrail:recommendation-grounding",
]);

function quickValidate(
  pack: DifferentiationPack,
  bypass: boolean,
): { passed: boolean; guardrailResults: GuardrailResult[] } {
  const validation = validateDifferentiationPack(pack);
  const grounding = checkRecommendationGrounding(pack);
  const allResults = [
    ...validation.guardrailResults,
    ...grounding.guardrailResults,
  ];

  // Without bypass: any blocked entry fails verdict (existing behavior).
  if (!bypass) {
    return {
      passed: allResults.every((g) => g.status !== "blocked"),
      guardrailResults: allResults,
    };
  }

  // With bypass: only STRUCTURAL blocks cause a repair pass. PII and
  // legal-boundary blocks would be overridden at the final validate gate
  // anyway, so making them trigger a 30s+ repair pass is wasted work.
  return {
    passed: allResults.every(
      (g) => g.status !== "blocked" || !STRUCTURAL_BLOCK_IDS.has(g.id),
    ),
    guardrailResults: allResults,
  };
}

const generatePackStep = createStep({
  id: "generate-differentiation-pack",
  inputSchema: evidenceLoadedSchema,
  outputSchema: packGeneratedSchema,
  execute: async ({ inputData }) => {
    const traceEvents: z.infer<typeof workflowTraceEventSchema>[] = [];
    let pack: DifferentiationPack | null = null;
    let generationMode: "agent" | "agent-repair" | null = null;
    let lastAgentError: Error | null = null;
    let lastValidationFailures: GuardrailResult[] = [];

    DEBUG("workflow", "generate-pack:start", () => ({
      audience: inputData.input.audience,
      jurisdiction: inputData.input.jurisdiction,
      evidenceCount: inputData.evidence.length,
    }));

    try {
      const candidate = await generateDifferentiationPackWithAgent({
        context: inputData.context,
        evidence: inputData.evidence,
        input: inputData.input,
        sanitizedTeacherNotes: inputData.sanitizedTeacherNotes,
        inputGuardrails: inputData.guardrailResults,
      });
      const verdict = quickValidate(
        {
          ...candidate,
          guardrailResults: [
            ...candidate.guardrailResults,
            ...inputData.guardrailResults,
          ],
        },
        inputData.input.bypassGuardrails,
      );
      if (verdict.passed) {
        pack = candidate;
        generationMode = "agent";
        DEBUG("workflow", "generate-pack:agent-ok", () => ({
          recommendations: candidate.recommendations.length,
          citations: candidate.citations.length,
        }));
        traceEvents.push({
          stepId: "generate-differentiation-pack",
          label: "Generate with agent",
          status: "success",
          detail:
            "Mastra differentiation agent produced a schema-valid, grounded pack on the first pass.",
        });
      } else {
        const failures = verdict.guardrailResults.filter(
          (item) => item.status === "blocked",
        );
        const repaired = await generateDifferentiationPackWithAgent({
          context: inputData.context,
          evidence: inputData.evidence,
          input: inputData.input,
          sanitizedTeacherNotes: inputData.sanitizedTeacherNotes,
          inputGuardrails: inputData.guardrailResults,
          prior: { pack: candidate, validationFailures: failures },
        });
        const repairedVerdict = quickValidate(
          {
            ...repaired,
            guardrailResults: [
              ...repaired.guardrailResults,
              ...inputData.guardrailResults,
            ],
          },
          inputData.input.bypassGuardrails,
        );
        DEBUG("workflow", "generate-pack:agent-repair-attempt", () => ({
          failureCount: failures.length,
          failureLabels: failures.map((f) => f.label),
        }));
        if (repairedVerdict.passed) {
          pack = repaired;
          generationMode = "agent-repair";
          DEBUG("workflow", "generate-pack:agent-repair-ok", () => ({
            recommendations: repaired.recommendations.length,
          }));
          traceEvents.push({
            stepId: "generate-differentiation-pack",
            label: "Generate with agent (repair pass)",
            status: "warning",
            detail: `Initial agent output failed validation (${failures
              .map((item) => item.label)
              .join(", ")}); a single repair pass produced a valid pack.`,
          });
        } else {
          lastValidationFailures = repairedVerdict.guardrailResults.filter(
            (item) => item.status === "blocked",
          );
          DEBUG(
            "workflow",
            "generate-pack:agent-repair-failed",
            () => ({
              failureLabels: lastValidationFailures.map((item) => item.label),
            }),
          );
          traceEvents.push({
            stepId: "generate-differentiation-pack",
            label: "Generate with agent",
            status: "failed",
            detail: `Agent output failed validation on both attempts: ${lastValidationFailures
              .map((item) => item.label)
              .join(", ")}.`,
          });
        }
      }
    } catch (err) {
      lastAgentError = err as Error;
      DEBUG("workflow", "generate-pack:agent-error", () => ({
        error: lastAgentError?.message,
      }));
      traceEvents.push({
        stepId: "generate-differentiation-pack",
        label: "Generate with agent",
        status: "failed",
        detail: `Agent generation failed: ${lastAgentError.message}`,
      });
    }

    if (!pack || !generationMode) {
      // No silent fallback. Surface the failure to the caller so the
      // dashboard can render the "Retry with guardrail bypass" affordance.
      // The bypass switch (input.bypassGuardrails) is already wired through
      // quickValidate so PII / legal blocks are downgraded — anything that
      // still fails here is structural (schema, grounding, fabricated id,
      // timeout, network) and the human needs to decide.
      const reason = lastAgentError
        ? lastAgentError.message
        : lastValidationFailures.length > 0
          ? `agent output failed validation on both attempts: ${lastValidationFailures.map((g) => g.label).join(", ")}`
          : "agent did not produce a valid differentiation pack";
      const error = new Error(`Differentiation generation failed: ${reason}`);
      (error as Error & { bypassAvailable?: boolean }).bypassAvailable = true;
      DEBUG("workflow", "generate-pack:throw", () => ({
        reason,
        bypassAvailable: true,
      }));
      throw error;
    }

    DEBUG("workflow", "generate-pack:done", () => ({
      generationMode,
      recommendations: pack.recommendations.length,
    }));

    return {
      ...inputData,
      pack,
      generationMode,
      workflowTrace: [...inputData.workflowTrace, ...traceEvents],
    };
  },
});

const validatePackStep = createStep({
  id: "validate-differentiation-pack",
  inputSchema: packGeneratedSchema,
  outputSchema: differentiationRunOutputSchema,
  execute: async ({ inputData, runId }) => {
    const validation = validateDifferentiationPack(inputData.pack);
    const grounding = checkRecommendationGrounding(inputData.pack);
    const generationGuardrail: GuardrailResult = {
      id: "guardrail:generation-mode",
      label: "Generation mode",
      status: inputData.generationMode === "agent" ? "passed" : "warning",
      detail:
        inputData.generationMode === "agent"
          ? "Mastra differentiation agent produced a valid pack on the first pass."
          : "Mastra differentiation agent self-repaired after a failed validation pass.",
    };

    const pack = {
      ...inputData.pack,
      guardrailResults: [
        ...inputData.pack.guardrailResults,
        ...validation.guardrailResults,
        ...grounding.guardrailResults,
        generationGuardrail,
      ],
    };

    if (!validation.passed) {
      const blocked = validation.guardrailResults
        .filter((result) => result.status === "blocked")
        .map((result) => result.detail)
        .join("; ");

      if (inputData.input.bypassGuardrails) {
        // Reviewer / demo override. Capture as a prominent guardrail entry
        // so the dashboard can render it in red, and let the run finish.
        pack.guardrailResults.push({
          id: "guardrail:bypass",
          label: "Guardrails bypassed (demo override)",
          status: "warning",
          detail: `Validation reported blocked items but the request set bypassGuardrails=true; pack returned anyway. Blocked: ${blocked}`,
        });
      } else {
        const error = new Error(
          `Differentiation pack failed validation: ${blocked}`,
        );
        // Tag so the route handler can surface a "retry with bypass" hint
        // to the dashboard.
        (error as Error & { bypassAvailable?: boolean }).bypassAvailable = true;
        throw error;
      }
    }

    return {
      runId,
      status: "completed" as const,
      createdAt: new Date().toISOString(),
      input: inputData.input,
      pack,
      workflowTrace: [
        ...inputData.workflowTrace,
        {
          stepId: "validate-differentiation-pack",
          label: "Validate output",
          status: "success" as const,
          detail:
            "Validated schema, citation grounding, recommendation/citation lexical overlap, student PII minimization, and legal/placement boundaries.",
        },
      ],
    };
  },
});

export const challengeDifferentiationWorkflow = createWorkflow({
  id: "challenge-differentiation-workflow",
  description:
    "Turns the local challenge IEP and lesson into a cited, classroom-safe differentiation pack for teachers.",
  inputSchema: differentiationRunInputSchema,
  outputSchema: differentiationRunOutputSchema,
})
  .then(screenRequestStep)
  .then(loadContextStep)
  .then(retrieveEvidenceStep)
  .then(generatePackStep)
  .then(validatePackStep)
  .commit();
