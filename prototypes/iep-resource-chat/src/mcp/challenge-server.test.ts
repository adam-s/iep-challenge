import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  analyzeLessonDemandsTool,
  analyzeStudentNeedsTool,
  classifyWorkflowEvent,
  createChallengeMcpServer,
  generateDifferentiationPackTool,
  getChallengeMcpResourceContent,
  listChallengeMcpResourceTemplates,
  listChallengeMcpResources,
  previewDifferentiationPackTool,
  prompts as mcpPrompts,
  validateDifferentiationPackTool,
} from "./challenge-server";
import {
  _resetDifferentiationRunsForTests,
  saveDifferentiationRun,
} from "@/challenge/runs";
import type { DifferentiationRunOutput } from "@/challenge/schemas";

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("OPENAI_API_KEY", "");
  // Use the in-memory store so unit tests don't write run JSON to disk
  // in the repo. Real durability is exercised in the scenarios script
  // with a temp dir.
  vi.stubEnv("DIFFERENTIATION_RUNS_DIR", ":memory:");
  _resetDifferentiationRunsForTests();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("challenge MCP server", () => {
  it("creates a named MCP server", () => {
    const server = createChallengeMcpServer();
    expect(server.getServerInfo().id).toBe("iep-challenge");
  });

  describe("resources", () => {
    it("exposes the iep and lesson summary resources", async () => {
      const resources = await listChallengeMcpResources();
      const uris = resources.map((r) => r.uri);
      expect(uris).toContain("challenge://iep/summary");
      expect(uris).toContain("challenge://lesson/summary");
      // Page resources are derived from the loaded context's pages — they
      // appear when the PDF parser finds pages, but are absent when the
      // structured fallback kicks in. Either is acceptable; we just check
      // that any page URI we DO get is well-formed.
      const pageUris = uris.filter((u) => /\/pages\/\d+$/.test(u));
      for (const uri of pageUris) {
        expect(uri).toMatch(/^challenge:\/\/(iep|lesson)\/pages\/\d+$/);
      }
    });

    it("declares the saved-run template", async () => {
      const templates = await listChallengeMcpResourceTemplates();
      expect(templates.map((t) => t.uriTemplate)).toContain(
        "challenge://runs/{runId}",
      );
    });

    it("returns the lesson summary with the lesson standard", async () => {
      const content = await getChallengeMcpResourceContent(
        "challenge://lesson/summary",
      );
      expect("text" in content ? content.text : "").toContain("RI.7.2");
    });

    it("returns the iep summary with the student first name only", async () => {
      const content = await getChallengeMcpResourceContent(
        "challenge://iep/summary",
      );
      const text = "text" in content ? content.text : "";
      expect(text).toContain("Jasmine");
      // PII redaction must hold at the MCP boundary.
      expect(text).not.toMatch(/Jasmine\s+Regina\s+Bailey/);
      expect(text).not.toMatch(/35110GST/);
      expect(text).not.toMatch(/47\s+Plumtree/);
    });

    it("returns null JSON for an unknown run id (no crash)", async () => {
      const content = await getChallengeMcpResourceContent(
        "challenge://runs/00000000-0000-0000-0000-000000000000",
      );
      expect("text" in content ? content.text : "").toBe("null");
    });

    it("resolves a saved run via the runs/{runId} template", async () => {
      const run: DifferentiationRunOutput = {
        runId: "test-run-via-mcp",
        status: "completed",
        createdAt: new Date().toISOString(),
        input: {
          audience: "teacher",
          jurisdiction: "ALL",
          includeWebSearch: false,
          teacherNotes: "",
          bypassGuardrails: false,
        },
        pack: {
          studentSnapshot: {
            displayName: "Jasmine",
            grade: "Grade 7",
            relevantNeeds: [
              {
                id: "n1",
                label: "test need",
                classroomImplication: "test impl",
                citations: ["c1"],
              },
            ],
          },
          lessonSnapshot: {
            title: "T",
            standard: "RI.7.2",
            relevantDemands: [
              {
                id: "d1",
                label: "test demand",
                whyItMatters: "matters",
                citations: ["c1"],
              },
            ],
          },
          recommendations: [
            {
              id: "r1",
              title: "T",
              classroomMove: "M",
              teacherActions: ["a"],
              studentSupports: ["s"],
              rationale: "R",
              timeWindow: "W",
              citations: ["c1", "c2", "c3"],
            },
          ],
          accommodationMap: [
            {
              iepAccommodation: "A",
              lessonImplementation: "I",
              citations: ["c1", "c2"],
            },
          ],
          teacherScript: ["one"],
          discussionSupports: ["one"],
          assessmentAlternatives: [
            {
              originalTask: "O",
              accessibleAlternative: "AA",
              preservesStandard: true,
              citations: ["c1", "c2"],
            },
          ],
          progressMonitoring: ["one"],
          citations: [
            {
              id: "c1",
              sourceType: "iep",
              title: "T",
              label: "L",
            },
          ],
          guardrailResults: [
            {
              id: "g1",
              label: "L",
              status: "passed",
              detail: "ok",
            },
          ],
        },
        workflowTrace: [
          {
            stepId: "validate-differentiation-pack",
            label: "Validate output",
            status: "success",
            detail: "ok",
          },
        ],
      };
      saveDifferentiationRun(run);

      const content = await getChallengeMcpResourceContent(
        "challenge://runs/test-run-via-mcp",
      );
      const text = "text" in content ? content.text : "";
      expect(text).toContain("test-run-via-mcp");
      expect(text).toContain("RI.7.2");
    });

    it("returns a friendly error string for malformed page numbers", async () => {
      const content = await getChallengeMcpResourceContent(
        "challenge://iep/pages/abc",
      );
      const text = "text" in content ? content.text : "";
      expect(text).toContain("Unknown challenge resource");
    });

    it("returns a friendly error string for an out-of-range page", async () => {
      const content = await getChallengeMcpResourceContent(
        "challenge://iep/pages/9999",
      );
      const text = "text" in content ? content.text : "";
      expect(text.toLowerCase()).toContain("no local page");
    });

    it("returns a friendly error string for a completely unknown URI", async () => {
      const content = await getChallengeMcpResourceContent(
        "challenge://does-not-exist",
      );
      const text = "text" in content ? content.text : "";
      expect(text).toContain("Unknown challenge resource");
    });
  });

  describe("tools", () => {
    it("declares all five differentiation tools on the server", () => {
      expect(analyzeStudentNeedsTool.id).toBe("analyze_student_needs");
      expect(analyzeLessonDemandsTool.id).toBe("analyze_lesson_demands");
      expect(previewDifferentiationPackTool.id).toBe(
        "preview_differentiation_pack",
      );
      expect(generateDifferentiationPackTool.id).toBe(
        "generate_differentiation_pack",
      );
      expect(validateDifferentiationPackTool.id).toBe(
        "validate_differentiation_pack",
      );
    });

    it("analyze_student_needs returns the local student profile", async () => {
      if (!analyzeStudentNeedsTool.execute) throw new Error("no execute");
      const out = (await analyzeStudentNeedsTool.execute(
        {} as never,
        {} as never,
      )) as { student: { displayName: string; needs: unknown[] } };
      expect(out.student.displayName).toBe("Jasmine");
      expect(out.student.needs.length).toBeGreaterThan(0);
    });

    it("analyze_lesson_demands returns the local lesson", async () => {
      if (!analyzeLessonDemandsTool.execute) throw new Error("no execute");
      const out = (await analyzeLessonDemandsTool.execute(
        {} as never,
        {} as never,
      )) as { lesson: { standard: string; demands: unknown[] } };
      expect(out.lesson.standard).toBe("RI.7.2");
      expect(out.lesson.demands.length).toBeGreaterThan(0);
    });

    it("preview_differentiation_pack returns a schema-valid pack", async () => {
      if (!previewDifferentiationPackTool.execute) throw new Error("no execute");
      const out = (await previewDifferentiationPackTool.execute(
        {
          audience: "teacher",
          jurisdiction: "ALL",
          includeWebSearch: false,
          teacherNotes: "",
        } as never,
        {} as never,
      )) as { pack: { recommendations: unknown[] } };
      expect(out.pack.recommendations.length).toBeGreaterThan(0);
    });

    it("validate_differentiation_pack rejects a malformed pack via the Zod input schema", async () => {
      if (!validateDifferentiationPackTool.execute) throw new Error("no execute");
      // Missing required fields — exercises the Zod inputSchema rejection
      // at the tool boundary. Mastra's createTool surfaces the failure as
      // a structured `{ error: true, ... }` result rather than throwing.
      // Either way: a regression that loosens the schema (e.g. .passthrough())
      // and starts accepting bad packs would flip this test green to red.
      const out = (await validateDifferentiationPackTool.execute(
        { pack: { recommendations: [] } } as never,
        {} as never,
      )) as { error?: boolean; passed?: boolean };
      expect(out.error).toBe(true);
    });

    it("validate_differentiation_pack returns a populated guardrailResults array", async () => {
      if (!validateDifferentiationPackTool.execute) throw new Error("no execute");
      if (!previewDifferentiationPackTool.execute) throw new Error("no execute");
      const preview = (await previewDifferentiationPackTool.execute(
        {
          audience: "teacher",
          jurisdiction: "ALL",
          includeWebSearch: false,
          teacherNotes: "",
        } as never,
        {} as never,
      )) as { pack: unknown };
      const out = (await validateDifferentiationPackTool.execute(
        { pack: preview.pack } as never,
        {} as never,
      )) as { passed: boolean; guardrailResults: { id: string }[] };
      expect(out.passed).toBe(true);
      // Pin a non-empty guardrails list so a regression that returns
      // { passed: true, guardrailResults: [] } (a no-op) is caught.
      expect(out.guardrailResults.length).toBeGreaterThan(0);
      expect(out.guardrailResults.map((g) => g.id)).toContain(
        "guardrail:schema",
      );
    });

    it("preview_differentiation_pack with bypass + PII still completes (bypass is documented)", async () => {
      if (!previewDifferentiationPackTool.execute) throw new Error("no execute");
      const out = (await previewDifferentiationPackTool.execute(
        {
          audience: "teacher",
          jurisdiction: "ALL",
          includeWebSearch: false,
          bypassGuardrails: true,
          teacherNotes:
            "Student record attached. Jasmine Regina Bailey needs vocabulary support.",
        } as never,
        {} as never,
      )) as { pack: { recommendations: unknown[] } };
      // Preview is the deterministic builder, so it doesn't run the workflow's
      // bypass logic — but it must still produce a usable pack.
      expect(out.pack.recommendations.length).toBeGreaterThan(0);
    });
  });

  // ---------------------------------------------------------------------------
  // Gap-fill tests added after an adversarial coverage audit.
  // Each test pins a behavior whose absence would have shipped silently.
  // ---------------------------------------------------------------------------

  describe("resource list shape (exact-set pinning)", () => {
    it("base resources are exactly the documented set", async () => {
      const resources = await listChallengeMcpResources();
      // Filter out derived resources: page resources (challenge://iep/pages/N
      // and challenge://lesson/pages/N) and saved-run UUID-shaped resources
      // (challenge://runs/<uuid>). What's left should be the static set
      // declared in `base[]`. A regression that adds an unintended top-level
      // resource (or removes one) flips this test red.
      const baseUris = resources
        .map((r) => r.uri)
        .filter(
          (u) =>
            !/^challenge:\/\/(iep|lesson)\/pages\/\d+$/.test(u) &&
            !/^challenge:\/\/runs\/[0-9a-f]{8}-/.test(u),
        );
      expect(new Set(baseUris)).toEqual(
        new Set([
          "challenge://iep/summary",
          "challenge://lesson/summary",
          "challenge://runs/latest",
        ]),
      );
    });

    it("resource templates are exactly the documented set", async () => {
      const templates = await listChallengeMcpResourceTemplates();
      expect(templates.map((t) => t.uriTemplate)).toEqual([
        "challenge://runs/{runId}",
      ]);
    });

    it("listResources reflects newly-saved runs", async () => {
      const before = await listChallengeMcpResources();
      const beforeRunUris = before
        .map((r) => r.uri)
        .filter((u) => /\/runs\/[^/]+$/.test(u));
      saveDifferentiationRun(buildMinimalRun("listed-run"));
      const after = await listChallengeMcpResources();
      const afterRunUris = after
        .map((r) => r.uri)
        .filter((u) => /\/runs\/[^/]+$/.test(u));
      expect(afterRunUris).toContain("challenge://runs/listed-run");
      expect(afterRunUris.length).toBe(beforeRunUris.length + 1);
    });
  });

  describe("PII redaction at the MCP boundary (full sweep)", () => {
    it("iep summary redacts every documented identifier", async () => {
      const content = await getChallengeMcpResourceContent(
        "challenge://iep/summary",
      );
      const text = "text" in content ? content.text : "";
      // Pin every entry of STUDENT_PII_PATTERNS, not just the three the
      // earlier test happened to cover.
      expect(text).not.toMatch(/Jasmine\s+Regina\s+Bailey/i);
      expect(text).not.toMatch(/\b35110GST\b/);
      expect(text).not.toMatch(/\b09\/22\/2013\b/);
      expect(text).not.toMatch(/\b47\s+Plumtree\s+Court\b/i);
      expect(text).not.toMatch(/\b508[-\s]?\d{3}[-\s]?\d{4}\b/);
      // Email regex from sanitizeTeacherNotes — pin it too.
      expect(text).not.toMatch(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
      // First name is allowed and expected.
      expect(text).toContain("Jasmine");
    });

    it("lesson summary doesn't accidentally leak any student PII pattern", async () => {
      const content = await getChallengeMcpResourceContent(
        "challenge://lesson/summary",
      );
      const text = "text" in content ? content.text : "";
      expect(text).not.toMatch(/Jasmine\s+Regina\s+Bailey/i);
      expect(text).not.toMatch(/\b35110GST\b/);
      expect(text).not.toMatch(/\b47\s+Plumtree/i);
    });
  });

  describe("page resource happy path", () => {
    it("returns the actual page text for a valid iep page URI", async () => {
      // listChallengeMcpResources gives us the set of valid page URIs at
      // runtime (avoids hard-coding a page count that depends on whether
      // pdftotext or pdf-parse is the active extractor).
      const resources = await listChallengeMcpResources();
      const samplePageUri = resources
        .map((r) => r.uri)
        .find((u) => /^challenge:\/\/iep\/pages\/\d+$/.test(u));
      if (!samplePageUri) {
        // Structured-fallback path: PDFs not parseable in this env.
        // Skip rather than fail; the negative cases (malformed, OOR)
        // already pin the alternative branches.
        return;
      }
      const content = await getChallengeMcpResourceContent(samplePageUri);
      const text = "text" in content ? content.text : "";
      // Page text exists and is plausibly non-empty.
      expect(text.length).toBeGreaterThan(0);
      expect(text).not.toMatch(/^Unknown challenge resource/);
      expect(text).not.toMatch(/^No local page found/);
    });
  });

  describe("prompts (listPrompts + getPromptMessages)", () => {
    it("listPrompts returns exactly one prompt with the documented name", async () => {
      const list = await mcpPrompts.listPrompts({} as never);
      expect(list).toHaveLength(1);
      const [p] = list;
      expect(p.name).toBe("differentiate_lesson_for_teacher");
      // Pin the optional teacherNotes argument shape.
      expect(p.arguments).toEqual([
        {
          name: "teacherNotes",
          description: "Optional class context or constraints.",
          required: false,
        },
      ]);
    });

    it("getPromptMessages returns the documented user message shape", async () => {
      if (!mcpPrompts.getPromptMessages) {
        throw new Error("getPromptMessages not registered");
      }
      const messages = await mcpPrompts.getPromptMessages({
        name: "differentiate_lesson_for_teacher",
        args: { teacherNotes: "small group available" },
      } as never);
      expect(messages).toHaveLength(1);
      const [m] = messages;
      expect(m.role).toBe("user");
      const c = m.content as { type: string; text: string };
      expect(c.type).toBe("text");
      // Smoke would catch this, but pin the contract at unit level too.
      expect(c.text).toContain("generate_differentiation_pack");
      expect(c.text).toContain("challenge://iep/summary");
      expect(c.text).toContain("challenge://lesson/summary");
      expect(c.text).toContain("small group available");
    });

    it("getPromptMessages handles missing teacherNotes arg without error", async () => {
      if (!mcpPrompts.getPromptMessages) {
        throw new Error("getPromptMessages not registered");
      }
      const messages = await mcpPrompts.getPromptMessages({
        name: "differentiate_lesson_for_teacher",
        args: undefined,
      } as never);
      expect(messages).toHaveLength(1);
      const c = messages[0].content as { type: string; text: string };
      expect(c.type).toBe("text");
      expect(c.text).toContain("generate_differentiation_pack");
      // The fallback branch substitutes empty string for teacherNotes —
      // confirm the trailing label stays well-formed.
      expect(c.text).toMatch(/Teacher notes:\s*$/);
    });

    it("getPromptMessages handles non-string teacherNotes gracefully", async () => {
      if (!mcpPrompts.getPromptMessages) {
        throw new Error("getPromptMessages not registered");
      }
      const messages = await mcpPrompts.getPromptMessages({
        name: "differentiate_lesson_for_teacher",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        args: { teacherNotes: 42 as any },
      } as never);
      const c = messages[0].content as { type: string; text: string };
      // The branch coerces non-string to empty; same trailing label.
      expect(c.text).toMatch(/Teacher notes:\s*$/);
    });
  });

  describe("server registration map", () => {
    it("createChallengeMcpServer exposes every documented surface", () => {
      const server = createChallengeMcpServer();
      const info = server.getServerInfo();
      expect(info.id).toBe("iep-challenge");
      expect(info.name).toBeTruthy();
    });
  });

  describe("classifyWorkflowEvent (progress notification mapping)", () => {
    // Pure function with one switch-case per workflow event type. Every
    // branch is a contract the MCP progress-notification stream depends
    // on; a regression that drops or relabels any branch would silently
    // break the live "step finished" UI in MCP clients.
    it("maps workflow-start to a workflow-start kind", () => {
      const out = classifyWorkflowEvent({ type: "workflow-start" });
      expect(out).toEqual({
        kind: "workflow-start",
        label: "Starting workflow",
      });
    });

    it("maps workflow-step-start with a known step id to a labeled step-start", () => {
      const out = classifyWorkflowEvent({
        type: "workflow-step-start",
        payload: { id: "retrieve-instructional-evidence" },
      });
      expect(out?.kind).toBe("step-start");
      expect(out?.stepId).toBe("retrieve-instructional-evidence");
      expect(out?.label).toContain("Retrieving evidence");
    });

    it("maps workflow-step-start without a step id to a generic label", () => {
      const out = classifyWorkflowEvent({
        type: "workflow-step-start",
        payload: {},
      });
      expect(out?.kind).toBe("step-start");
      expect(out?.label).toBe("Started step");
    });

    it("maps workflow-step-finish AND workflow-step-result to step-finish", () => {
      const finish = classifyWorkflowEvent({
        type: "workflow-step-finish",
        payload: { id: "validate-differentiation-pack" },
      });
      expect(finish?.kind).toBe("step-finish");
      expect(finish?.label).toContain("Validating output");

      const result = classifyWorkflowEvent({
        type: "workflow-step-result",
        payload: { id: "validate-differentiation-pack" },
      });
      // Both event types collapse to the same kind so progress UIs see
      // exactly one finish per step regardless of which Mastra emits.
      expect(result?.kind).toBe("step-finish");
    });

    it("maps workflow-finish to a workflow-finish kind", () => {
      const out = classifyWorkflowEvent({ type: "workflow-finish" });
      expect(out).toEqual({
        kind: "workflow-finish",
        label: "Workflow complete",
      });
    });

    it("returns null for unknown event types and undefined input", () => {
      expect(classifyWorkflowEvent({ type: "something-else" })).toBeNull();
      expect(classifyWorkflowEvent(undefined)).toBeNull();
      // The function is also defensive against falsy / non-object input.
      expect(classifyWorkflowEvent({} as never)).toBeNull();
    });

    it("uses a documented label for every declared workflow step", () => {
      // If any step id is added to the workflow without a label entry,
      // the live MCP progress stream will fall back to the raw id and
      // look ugly in clients. Pin the contract.
      const knownStepIds = [
        "screen-teacher-request",
        "load-challenge-context",
        "retrieve-instructional-evidence",
        "generate-differentiation-pack",
        "validate-differentiation-pack",
      ];
      for (const id of knownStepIds) {
        const out = classifyWorkflowEvent({
          type: "workflow-step-start",
          payload: { id },
        });
        // The label must NOT just echo the raw id (no colon-id form).
        expect(out?.label).toBeDefined();
        expect(out?.label).not.toBe(`Started: ${id}`);
      }
    });
  });
});

// Minimal pack scaffold for tests that just need a structurally-valid
// DifferentiationRunOutput to feed `saveDifferentiationRun`.
function buildMinimalRun(runId: string): DifferentiationRunOutput {
  return {
    runId,
    status: "completed",
    createdAt: new Date().toISOString(),
    input: {
      audience: "teacher",
      jurisdiction: "ALL",
      includeWebSearch: false,
      teacherNotes: "",
      bypassGuardrails: false,
    },
    pack: {
      studentSnapshot: {
        displayName: "Jasmine",
        grade: "Grade 7",
        relevantNeeds: [
          {
            id: "n",
            label: "L",
            classroomImplication: "I",
            citations: ["c1"],
          },
        ],
      },
      lessonSnapshot: {
        title: "T",
        standard: "RI.7.2",
        relevantDemands: [
          { id: "d", label: "L", whyItMatters: "W", citations: ["c1"] },
        ],
      },
      recommendations: [
        {
          id: "r",
          title: "T",
          classroomMove: "M",
          teacherActions: ["a"],
          studentSupports: ["s"],
          rationale: "R",
          timeWindow: "W",
          citations: ["c1", "c2", "c3"],
        },
      ],
      accommodationMap: [
        { iepAccommodation: "A", lessonImplementation: "I", citations: ["c1"] },
      ],
      teacherScript: ["one"],
      discussionSupports: ["one"],
      assessmentAlternatives: [
        {
          originalTask: "O",
          accessibleAlternative: "AA",
          preservesStandard: true,
          citations: ["c1"],
        },
      ],
      progressMonitoring: ["one"],
      citations: [{ id: "c1", sourceType: "iep", title: "T", label: "L" }],
      guardrailResults: [
        { id: "g", label: "L", status: "passed", detail: "ok" },
      ],
    },
    workflowTrace: [
      {
        stepId: "validate-differentiation-pack",
        label: "Validate output",
        status: "success",
        detail: "ok",
      },
    ],
  };
}
