import { createTool } from "@mastra/core/tools";
import { MCPServer } from "@mastra/mcp";
import type {
  MCPServerPrompts,
  MCPServerResources,
  Resource,
  ResourceTemplate,
} from "@mastra/mcp";
import type { PromptMessage } from "@modelcontextprotocol/sdk/types.js";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { loadChallengeContext, summarizeResource } from "@/challenge/context";
import { buildDifferentiationPack } from "@/challenge/differentiation-pack";
import { retrieveInstructionalEvidence } from "@/challenge/evidence";
import {
  checkRecommendationGrounding,
  sanitizeTeacherNotes,
  validateDifferentiationPack,
} from "@/challenge/guardrails";
import {
  getDifferentiationRun,
  getLatestDifferentiationRun,
  listDifferentiationRuns,
  saveDifferentiationRun,
  subscribeToDifferentiationRuns,
} from "@/challenge/runs";
import {
  differentiationPackSchema,
  differentiationRunInputSchema,
  differentiationRunOutputSchema,
} from "@/challenge/schemas";
import { challengeDifferentiationWorkflow } from "@/challenge/workflow";

export async function listChallengeMcpResources(): Promise<Resource[]> {
  const context = await loadChallengeContext();
  const base: Resource[] = [
    {
      uri: "challenge://iep/summary",
      name: "Challenge IEP Summary",
      description: "Structured, first-name-only summary of the local challenge IEP.",
      mimeType: "application/json",
    },
    {
      uri: "challenge://lesson/summary",
      name: "Challenge Lesson Summary",
      description: "Structured summary of the local grade 7 ELA lesson.",
      mimeType: "application/json",
    },
    {
      uri: "challenge://runs/latest",
      name: "Latest Local Differentiation Run",
      description:
        "Most recent generated differentiation workflow output in this local MCP server process.",
      mimeType: "application/json",
    },
  ];

  const pageResources = context.pages.map((page) => ({
    uri: `challenge://${page.document}/pages/${page.pageNumber}`,
    name: `${page.document.toUpperCase()} page ${page.pageNumber}`,
    description: `Local challenge ${page.document} page ${page.pageNumber}.`,
    mimeType: "text/plain",
  }));

  // Saved runs are listed concretely so the MCP read handler (which
  // gates on the listed-resource set, not the resource template) can
  // resolve `challenge://runs/{runId}` URIs.
  const runResources = listDifferentiationRuns().map((run) => ({
    uri: `challenge://runs/${run.runId}`,
    name: `Differentiation Run ${run.runId}`,
    description: `Saved differentiation workflow output (${run.status}).`,
    mimeType: "application/json",
  }));

  return [...base, ...pageResources, ...runResources];
}

export async function listChallengeMcpResourceTemplates(): Promise<
  ResourceTemplate[]
> {
  return [
    {
      uriTemplate: "challenge://runs/{runId}",
      name: "Differentiation Run",
      description: "A saved differentiation workflow output by run id.",
      mimeType: "application/json",
    },
  ];
}

export async function getChallengeMcpResourceContent(uri: string) {
  const context = await loadChallengeContext();

  if (uri === "challenge://iep/summary") {
    return { text: JSON.stringify(summarizeResource(context, "iep"), null, 2) };
  }
  if (uri === "challenge://lesson/summary") {
    return {
      text: JSON.stringify(summarizeResource(context, "lesson"), null, 2),
    };
  }
  if (uri === "challenge://runs/latest") {
    return {
      text: JSON.stringify(getLatestDifferentiationRun(), null, 2),
    };
  }
  const runMatch = uri.match(/^challenge:\/\/runs\/([^/]+)$/);
  if (runMatch) {
    return {
      text: JSON.stringify(getDifferentiationRun(runMatch[1]), null, 2),
    };
  }

  const pageMatch = uri.match(/^challenge:\/\/(iep|lesson)\/pages\/(\d+)$/);
  if (pageMatch) {
    const [, document, pageNumber] = pageMatch;
    const page = context.pages.find(
      (candidate) =>
        candidate.document === document &&
        candidate.pageNumber === Number(pageNumber),
    );
    if (!page) {
      return { text: `No local page found for ${uri}.` };
    }
    return { text: page.text };
  }

  return { text: `Unknown challenge resource: ${uri}` };
}

export const analyzeStudentNeedsTool = createTool({
  id: "analyze_student_needs",
  description:
    "Return the structured student need map derived from the local challenge IEP.",
  inputSchema: z.object({}),
  outputSchema: z.object({ student: z.unknown() }),
  execute: async () => {
    const context = await loadChallengeContext();
    return { student: context.student };
  },
});

export const analyzeLessonDemandsTool = createTool({
  id: "analyze_lesson_demands",
  description:
    "Return the structured lesson demand map derived from the local grade 7 ELA challenge lesson.",
  inputSchema: z.object({}),
  outputSchema: z.object({ lesson: z.unknown() }),
  execute: async () => {
    const context = await loadChallengeContext();
    return { lesson: context.lesson };
  },
});

// Workflow steps in declared order — used to drive progress denominators
// and to label notifications even when the underlying event payload only
// carries a step id.
const WORKFLOW_STEP_IDS = [
  "screen-teacher-request",
  "load-challenge-context",
  "retrieve-instructional-evidence",
  "generate-differentiation-pack",
  "validate-differentiation-pack",
] as const;

const WORKFLOW_STEP_LABELS: Record<string, string> = {
  "screen-teacher-request": "Screening teacher request",
  "load-challenge-context": "Loading IEP and lesson",
  "retrieve-instructional-evidence": "Retrieving evidence",
  "generate-differentiation-pack": "Generating differentiation pack",
  "validate-differentiation-pack": "Validating output",
};

type ProgressEvent = {
  kind: "step-start" | "step-finish" | "workflow-start" | "workflow-finish";
  stepId?: string;
  label: string;
};

export function classifyWorkflowEvent(
  event: { type?: string; payload?: { id?: string } } | undefined,
): ProgressEvent | null {
  if (!event || typeof event !== "object") return null;
  const stepId = event.payload?.id;
  switch (event.type) {
    case "workflow-start":
      return { kind: "workflow-start", label: "Starting workflow" };
    case "workflow-step-start":
      return {
        kind: "step-start",
        stepId,
        label: stepId
          ? `Started: ${WORKFLOW_STEP_LABELS[stepId] ?? stepId}`
          : "Started step",
      };
    case "workflow-step-result":
    case "workflow-step-finish":
      return {
        kind: "step-finish",
        stepId,
        label: stepId
          ? `Finished: ${WORKFLOW_STEP_LABELS[stepId] ?? stepId}`
          : "Finished step",
      };
    case "workflow-finish":
      return { kind: "workflow-finish", label: "Workflow complete" };
    default:
      return null;
  }
}

export const generateDifferentiationPackTool = createTool({
  id: "generate_differentiation_pack",
  description:
    "Run the Mastra workflow that generates a cited, classroom-safe differentiation pack for the challenge lesson and IEP. Streams per-step progress notifications when the client passes a progressToken in the call's _meta.",
  inputSchema: differentiationRunInputSchema,
  outputSchema: z.object({ run: z.unknown() }),
  execute: async (input, ctx) => {
    const parsedInput = differentiationRunInputSchema.parse(input);
    const runId = randomUUID();
    const run = await challengeDifferentiationWorkflow.createRun({ runId });

    // Pull MCP request extras when invoked over the protocol. Direct unit
    // tests pass `{}` here — that's fine, we just won't emit notifications.
    const mcpExtra = (ctx as { mcp?: { extra?: unknown } } | undefined)?.mcp
      ?.extra as
      | {
          _meta?: { progressToken?: string | number };
          sendNotification?: (notification: unknown) => Promise<void>;
        }
      | undefined;
    const progressToken = mcpExtra?._meta?.progressToken;
    const sendNotification = mcpExtra?.sendNotification;
    const canStream =
      progressToken !== undefined && typeof sendNotification === "function";

    const totalSteps = WORKFLOW_STEP_IDS.length;
    let completedSteps = 0;
    let notifyDisabled = false;

    const emit = async (evt: ProgressEvent) => {
      if (!canStream || notifyDisabled) return;
      if (evt.kind === "step-finish") completedSteps += 1;
      try {
        await sendNotification!({
          method: "notifications/progress",
          params: {
            progressToken,
            progress: completedSteps,
            total: totalSteps,
            message: evt.label,
          },
        });
      } catch {
        // Closed pipe or unhappy client — stop emitting but let the
        // workflow finish so the persisted run is still useful.
        notifyDisabled = true;
      }
    };

    // Mastra emits events while `run.start` is executing; `watch`
    // attaches a synchronous listener for them.
    const pendingEmits: Promise<void>[] = [];
    const unsubscribe = run.watch((event) => {
      const classified = classifyWorkflowEvent(
        event as { type?: string; payload?: { id?: string } },
      );
      if (classified) pendingEmits.push(emit(classified));
    });

    let result;
    try {
      result = await run.start({ inputData: parsedInput });
    } finally {
      try {
        unsubscribe();
      } catch {
        // Best-effort.
      }
      // Make sure every queued notification has flushed before we
      // return — clients otherwise see the final tool result before
      // the last progress tick, which is confusing.
      await Promise.allSettled(pendingEmits);
    }

    if (result.status !== "success") {
      throw new Error(`workflow ended with status ${result.status}`);
    }
    const output = differentiationRunOutputSchema.parse(result.result);
    return { run: saveDifferentiationRun(output) };
  },
});

export const validateDifferentiationPackTool = createTool({
  id: "validate_differentiation_pack",
  description:
    "Validate a differentiation pack for schema conformance, citation grounding, PII minimization, and legal/placement boundaries.",
  inputSchema: z.object({ pack: differentiationPackSchema }),
  outputSchema: z.object({
    passed: z.boolean(),
    guardrailResults: z.array(z.unknown()),
  }),
  execute: async ({ pack }) => validateDifferentiationPack(pack),
});

export const previewDifferentiationPackTool = createTool({
  id: "preview_differentiation_pack",
  description:
    "Generate a deterministic preview pack without running the full workflow runner. Useful for MCP clients that want a fast draft.",
  inputSchema: differentiationRunInputSchema,
  outputSchema: z.object({ pack: differentiationPackSchema }),
  execute: async (input) => {
    const parsedInput = differentiationRunInputSchema.parse(input);
    const context = await loadChallengeContext();
    const evidence = await retrieveInstructionalEvidence({
      context,
      input: parsedInput,
    });
    const { sanitizedTeacherNotes, guardrailResults } = sanitizeTeacherNotes(
      parsedInput.teacherNotes,
    );
    const pack = buildDifferentiationPack({
      context,
      evidence,
      input: parsedInput,
      sanitizedTeacherNotes,
      guardrailResults,
    });
    const validation = validateDifferentiationPack(pack);
    const grounding = checkRecommendationGrounding(pack);
    return {
      pack: {
        ...pack,
        guardrailResults: [
          ...pack.guardrailResults,
          ...validation.guardrailResults,
          ...grounding.guardrailResults,
          {
            id: "guardrail:generation-mode",
            label: "Generation mode",
            status: "warning" as const,
            detail:
              "Fast MCP preview used the deterministic classroom-pack builder instead of the full workflow runner.",
          },
        ],
      },
    };
  },
});

export const resources: MCPServerResources = {
  listResources: async () => listChallengeMcpResources(),
  resourceTemplates: async () => listChallengeMcpResourceTemplates(),
  getResourceContent: async ({ uri }) => getChallengeMcpResourceContent(uri),
};

export const prompts: MCPServerPrompts = {
  listPrompts: async () => [
    {
      name: "differentiate_lesson_for_teacher",
      description:
        "Generate teacher-facing lesson modifications grounded in the local challenge IEP, lesson, and evidence sources.",
      arguments: [
        {
          name: "teacherNotes",
          description: "Optional class context or constraints.",
          required: false,
        },
      ],
    },
  ],
  getPromptMessages: async ({ args }) => {
    const teacherNotes =
      typeof args?.teacherNotes === "string" ? args.teacherNotes : "";
    const messages: PromptMessage[] = [
      {
        role: "user",
        content: {
          type: "text",
          text: `Use the challenge://iep/summary and challenge://lesson/summary resources, then call generate_differentiation_pack for a teacher-facing pack. Keep the output instructional, cited, and first-name-only. Teacher notes: ${teacherNotes}`,
        },
      },
    ];
    return messages;
  },
};

export function createChallengeMcpServer() {
  const server = new MCPServer({
    id: "iep-challenge",
    name: "IEP Differentiation Challenge",
    version: "0.1.0",
    description:
      "MCP server for the IEP/lesson differentiation challenge using Mastra workflows and guardrails.",
    tools: {
      analyze_student_needs: analyzeStudentNeedsTool,
      analyze_lesson_demands: analyzeLessonDemandsTool,
      generate_differentiation_pack: generateDifferentiationPackTool,
      validate_differentiation_pack: validateDifferentiationPackTool,
      preview_differentiation_pack: previewDifferentiationPackTool,
    },
    workflows: {
      challengeDifferentiationWorkflow,
    },
    resources,
    prompts,
  });

  // The MCP read handler validates URIs against a CACHED listResources
  // result, so newly-saved runs are invisible until we invalidate. Without
  // this, every `challenge://runs/{runId}` read after the cache warms
  // returns -32603 even though the run exists.
  subscribeToDifferentiationRuns(() => {
    void server.resources.notifyListChanged().catch(() => {
      // Best-effort: clients can recover by re-listing on their own.
    });
  });

  return server;
}
