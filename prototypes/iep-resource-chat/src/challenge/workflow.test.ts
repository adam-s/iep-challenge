import { afterEach, describe, expect, it, vi } from "vitest";
import { challengeDifferentiationWorkflow } from "./workflow";
import { differentiationRunInputSchema } from "./schemas";
import * as differentiationAgentModule from "./differentiation-agent";
import { buildChallengeContextFromPages } from "./context";
import { buildDifferentiationPack } from "./differentiation-pack";
import { fallbackInstructionalEvidence } from "./evidence";
import { sanitizeTeacherNotes } from "./guardrails";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("challenge differentiation workflow", () => {
  it("throws with bypassAvailable=true when the agent is unavailable", async () => {
    // No silent deterministic fallback. When the agent can't run (no API
    // key here), the workflow surfaces a hard failure tagged with
    // `bypassAvailable: true` so the dashboard can render a "Retry with
    // guardrail bypass" button. The human decides — never canned content.
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("OPENAI_API_KEY", "");

    const input = differentiationRunInputSchema.parse({
      audience: "teacher",
      jurisdiction: "ALL",
      includeWebSearch: false,
      teacherNotes: "",
    });
    const run = await challengeDifferentiationWorkflow.createRun({
      runId: "test-agent-unavailable",
    });
    const result = await run.start({ inputData: input });

    expect(result.status).toBe("failed");
    if (result.status !== "failed") return;

    const err = result.error as Error & { bypassAvailable?: boolean };
    expect(err.message).toMatch(/Differentiation generation failed/i);
    expect(err.bypassAvailable).toBe(true);
  });

  it("uses agent output and marks generation-mode as passed when the agent succeeds", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("OPENAI_API_KEY", "");

    const input = differentiationRunInputSchema.parse({
      audience: "teacher",
      jurisdiction: "ALL",
      includeWebSearch: false,
      teacherNotes: "",
    });
    const context = buildChallengeContextFromPages({
      challengeRoot: "/tmp/challenge",
      pages: [],
    });
    const evidence = fallbackInstructionalEvidence();
    const { sanitizedTeacherNotes, guardrailResults } = sanitizeTeacherNotes("");
    const expectedPack = buildDifferentiationPack({
      context,
      evidence,
      input,
      sanitizedTeacherNotes,
      guardrailResults,
    });
    expectedPack.recommendations[0].title = "Agent-generated pack signature";

    const spy = vi
      .spyOn(differentiationAgentModule, "generateDifferentiationPackWithAgent")
      .mockResolvedValue(expectedPack);

    const run = await challengeDifferentiationWorkflow.createRun({
      runId: "test-agent-success",
    });
    const result = await run.start({ inputData: input });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;

    expect(spy).toHaveBeenCalled();
    expect(result.result.pack.recommendations[0].title).toBe(
      "Agent-generated pack signature",
    );
    const generationMode = result.result.pack.guardrailResults.find(
      (item) => item.id === "guardrail:generation-mode",
    );
    expect(generationMode?.status).toBe("passed");
  });

  it("triggers a repair pass when the first agent output fails validation", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("OPENAI_API_KEY", "");

    const input = differentiationRunInputSchema.parse({
      audience: "teacher",
      jurisdiction: "ALL",
      includeWebSearch: false,
      teacherNotes: "",
    });
    const context = buildChallengeContextFromPages({
      challengeRoot: "/tmp/challenge",
      pages: [],
    });
    const evidence = fallbackInstructionalEvidence();
    const { sanitizedTeacherNotes, guardrailResults } = sanitizeTeacherNotes("");
    const goodPack = buildDifferentiationPack({
      context,
      evidence,
      input,
      sanitizedTeacherNotes,
      guardrailResults,
    });
    // Build a pack the validator will reject for a known reason: legal advice.
    const badPack = structuredClone(goodPack);
    badPack.teacherScript[0] = "Recommend a placement change for this student.";

    const spy = vi
      .spyOn(differentiationAgentModule, "generateDifferentiationPackWithAgent")
      .mockResolvedValueOnce(badPack)
      .mockResolvedValueOnce(goodPack);

    const run = await challengeDifferentiationWorkflow.createRun({
      runId: "test-agent-repair",
    });
    const result = await run.start({ inputData: input });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;

    // Both agent invocations should fire: first the candidate, then the repair.
    expect(spy).toHaveBeenCalledTimes(2);
    // The second call must include `prior` with the failure context so the
    // model can self-correct.
    const repairBundle = spy.mock.calls[1][0];
    expect(repairBundle.prior).toBeDefined();
    expect(repairBundle.prior?.validationFailures.length ?? 0).toBeGreaterThan(0);

    const generationMode = result.result.pack.guardrailResults.find(
      (item) => item.id === "guardrail:generation-mode",
    );
    expect(generationMode?.status).toBe("warning");
    expect(generationMode?.detail).toMatch(/self-repaired/i);
    expect(
      result.result.workflowTrace.some(
        (event) =>
          event.stepId === "generate-differentiation-pack" &&
          /repair pass/i.test(event.label),
      ),
    ).toBe(true);
  });
});
