import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import * as differentiationAgentModule from "@/challenge/differentiation-agent";
import { buildChallengeContextFromPages } from "@/challenge/context";
import { buildDifferentiationPack } from "@/challenge/differentiation-pack";
import { fallbackInstructionalEvidence } from "@/challenge/evidence";
import { sanitizeTeacherNotes } from "@/challenge/guardrails";
import { differentiationRunInputSchema } from "@/challenge/schemas";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/differentiation-runs", () => {
  it("returns 500 with bypassAvailable=true when the agent is unavailable", async () => {
    // No deterministic fallback: when the agent can't run (no API key
    // here), the route surfaces a hard error so the dashboard can offer
    // the human a "Retry with guardrail bypass" button instead of silently
    // serving a canned pack.
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("OPENAI_API_KEY", "");

    const response = await POST(
      new Request("https://example.test/api/differentiation-runs", {
        method: "POST",
        body: JSON.stringify({
          audience: "teacher",
          jurisdiction: "ALL",
          includeWebSearch: false,
          teacherNotes: "Small group support is available today.",
        }),
      }),
    );
    const json = await response.json();

    expect(response.status).toBe(500);
    expect(json.bypassAvailable).toBe(true);
    expect(json.detail).toMatch(/Differentiation generation failed/i);
  });

  it("rejects malformed JSON with HTTP 400", async () => {
    const response = await POST(
      new Request("https://example.test/api/differentiation-runs", {
        method: "POST",
        body: "not-json",
      }),
    );
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toMatch(/invalid request body/i);
  });

  it("rejects an unknown audience value with HTTP 400", async () => {
    const response = await POST(
      new Request("https://example.test/api/differentiation-runs", {
        method: "POST",
        body: JSON.stringify({
          audience: "wizard",
          jurisdiction: "ALL",
          includeWebSearch: false,
        }),
      }),
    );
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toMatch(/invalid request body/i);
  });

  it("rejects an unknown jurisdiction value with HTTP 400", async () => {
    const response = await POST(
      new Request("https://example.test/api/differentiation-runs", {
        method: "POST",
        body: JSON.stringify({
          audience: "teacher",
          jurisdiction: "ZZ",
          includeWebSearch: false,
        }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("returns 500 with bypassAvailable=true when the validator blocks", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("OPENAI_API_KEY", "");

    // Embedding the canonical full student name into teacherNotes makes the
    // pack's `teacherNotesUsed` field trip the STUDENT_PII_PATTERNS check.
    const response = await POST(
      new Request("https://example.test/api/differentiation-runs", {
        method: "POST",
        body: JSON.stringify({
          audience: "teacher",
          jurisdiction: "ALL",
          includeWebSearch: false,
          teacherNotes:
            "Student record attached. Jasmine Regina Bailey needs vocabulary support.",
        }),
      }),
    );
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.bypassAvailable).toBe(true);
    expect(json.detail).toMatch(/identifier|pii|validation/i);
  });

  it("returns 200 with a bypass guardrail entry when bypassGuardrails=true", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("OPENAI_API_KEY", "");

    // Mock the agent so the route can complete without a real API call.
    // The mock returns a pack that intentionally contains the canonical
    // PII pattern (Jasmine's full name) to confirm the validator blocks
    // it and the bypass switch downgrades the block to a warning.
    const input = differentiationRunInputSchema.parse({
      audience: "teacher",
      jurisdiction: "ALL",
      includeWebSearch: false,
      bypassGuardrails: true,
      teacherNotes:
        "Student record attached. Jasmine Regina Bailey needs vocabulary support.",
    });
    const context = buildChallengeContextFromPages({
      challengeRoot: "/tmp/challenge",
      pages: [],
    });
    const evidence = fallbackInstructionalEvidence();
    const { sanitizedTeacherNotes, guardrailResults } = sanitizeTeacherNotes(
      input.teacherNotes,
    );
    const mockPack = buildDifferentiationPack({
      context,
      evidence,
      input,
      sanitizedTeacherNotes,
      guardrailResults,
    });
    // Inject the PII pattern into a teacher-facing field so the OUTPUT
    // validator's `guardrail:student-pii` blocks. With bypass=true, the
    // workflow's validatePackStep adds a `guardrail:bypass` warning entry
    // instead of throwing.
    mockPack.teacherScript[0] = "Jasmine Regina Bailey should use this support.";
    vi.spyOn(differentiationAgentModule, "generateDifferentiationPackWithAgent")
      .mockResolvedValue(mockPack);

    const response = await POST(
      new Request("https://example.test/api/differentiation-runs", {
        method: "POST",
        body: JSON.stringify({
          audience: "teacher",
          jurisdiction: "ALL",
          includeWebSearch: false,
          bypassGuardrails: true,
          teacherNotes:
            "Student record attached. Jasmine Regina Bailey needs vocabulary support.",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.status).toBe("completed");
    expect(
      json.pack.guardrailResults.find(
        (g: { id: string }) => g.id === "guardrail:bypass",
      ),
    ).toBeDefined();
  });

  it("rejects a teacherNotes field that exceeds the documented cap", async () => {
    const response = await POST(
      new Request("https://example.test/api/differentiation-runs", {
        method: "POST",
        body: JSON.stringify({
          audience: "teacher",
          jurisdiction: "ALL",
          includeWebSearch: false,
          teacherNotes: "x".repeat(500_001),
        }),
      }),
    );
    expect(response.status).toBe(400);
  });
});
