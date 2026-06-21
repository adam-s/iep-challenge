#!/usr/bin/env node
/**
 * Smoke test the local IEP challenge MCP server over stdio.
 *
 * This intentionally starts the server through the direct tsx binary instead of
 * `npm run`, because npm lifecycle output can corrupt MCP stdio framing.
 */
import { MCPClient } from "@mastra/mcp";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "..");
const TSX = resolve(REPO, "node_modules/.bin/tsx");
const RUNS_DIR = mkdtempSync(join(tmpdir(), "iep-smoke-"));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  const client = new MCPClient({
    id: `iep-challenge-smoke-${Date.now()}`,
    servers: {
      iep: {
        command: TSX,
        args: ["src/mcp/challenge-stdio.ts"],
        cwd: REPO,
        env: {
          ...process.env,
          // Keep the smoke deterministic and offline-friendly. The workflow
          // should fall back to local challenge context and official-source
          // evidence when DB/model credentials are absent.
          DATABASE_URL: "",
          OPENAI_API_KEY: "",
          TAVILY_API_KEY: "",
          DIFFERENTIATION_RUNS_DIR: RUNS_DIR,
        },
        stderr: "pipe",
      },
    },
    timeout: 60_000,
  });

  try {
    const resources = await client.resources.list();
    const iepResources = resources.iep ?? [];
    assert(
      iepResources.some((resource) => resource.uri === "challenge://iep/summary"),
      "missing IEP summary resource",
    );
    assert(
      iepResources.some(
        (resource) => resource.uri === "challenge://lesson/summary",
      ),
      "missing lesson summary resource",
    );
    assert(
      iepResources.some((resource) => resource.uri === "challenge://runs/latest"),
      "missing latest run resource",
    );

    const lesson = await client.resources.read(
      "iep",
      "challenge://lesson/summary",
    );
    const lessonText =
      lesson.contents[0] && "text" in lesson.contents[0]
        ? lesson.contents[0].text
        : "";
    assert(lessonText.includes("RI.7.2"), "lesson summary did not include RI.7.2");

    const prompts = await client.prompts.list();
    assert(
      prompts.iep?.some(
        (prompt) => prompt.name === "differentiate_lesson_for_teacher",
      ),
      "missing teacher differentiation prompt",
    );

    const prompt = await client.prompts.get({
      serverName: "iep",
      name: "differentiate_lesson_for_teacher",
      args: { teacherNotes: "Keep the output concise and classroom-ready." },
    });
    const promptText =
      prompt.messages[0]?.content.type === "text"
        ? prompt.messages[0].content.text
        : "";
    assert(
      promptText.includes("generate_differentiation_pack"),
      "prompt did not guide client toward the generation tool",
    );

    const tools = await client.listTools();
    const expectedTools = [
      "iep_analyze_student_needs",
      "iep_analyze_lesson_demands",
      "iep_preview_differentiation_pack",
      "iep_generate_differentiation_pack",
      "iep_validate_differentiation_pack",
    ];
    for (const toolName of expectedTools) {
      assert(tools[toolName], `missing MCP tool ${toolName}`);
    }

    const needs = await tools.iep_analyze_student_needs.execute({});
    assert(needs.student.displayName === "Jasmine", "student tool returned wrong profile");

    const lessonDemands = await tools.iep_analyze_lesson_demands.execute({});
    assert(
      lessonDemands.lesson.standard === "RI.7.2",
      "lesson tool returned wrong standard",
    );

    const previewTool = tools.iep_preview_differentiation_pack;
    assert(previewTool, "missing preview differentiation pack tool");

    const preview = await previewTool.execute({
      audience: "teacher",
      jurisdiction: "ALL",
      includeWebSearch: false,
      teacherNotes: "Need a concise teacher preview with citations.",
    });

    assert(
      preview.pack.recommendations.length >= 4,
      "preview pack did not include enough recommendations",
    );
    assert(
      preview.pack.guardrailResults.length >= 8,
      "preview pack did not include full guardrail results",
    );

    const validation = await tools.iep_validate_differentiation_pack.execute({
      pack: preview.pack,
    });
    assert(validation.passed, "validate tool rejected the preview pack");

    // The deterministic preview + validate path is the offline contract.
    // `generate_differentiation_pack` runs the live agent through the full
    // workflow and needs OPENAI_API_KEY; we don't exercise it from this
    // smoke test, which is intentionally offline-friendly. End-to-end live
    // coverage lives in `scripts/snapshot-differentiate.mjs` against a
    // running dev server.

    console.log(
      JSON.stringify(
        {
          resources: iepResources.length,
          prompts: prompts.iep?.map((item) => item.name) ?? [],
          tools: Object.keys(tools),
          student: needs.student.displayName,
          standard: lessonDemands.lesson.standard,
          recommendations: preview.pack.recommendations.length,
          guardrails: preview.pack.guardrailResults.length,
        },
        null,
        2,
      ),
    );
  } finally {
    await client.disconnect();
    try {
      rmSync(RUNS_DIR, { recursive: true, force: true });
    } catch {
      // Best-effort cleanup of the temp dir.
    }
  }
}

main().catch((error) => {
  console.error("MCP smoke test failed:", error);
  process.exit(1);
});
