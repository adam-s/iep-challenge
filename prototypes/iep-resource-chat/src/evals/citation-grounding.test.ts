import { describe, expect, it } from "vitest";
import {
  evaluateAnswerCitations,
  runEvalQuestions,
  type EvalQuestion,
} from "./citation-grounding";

const question: EvalQuestion = {
  question: "What source supports reading intervention?",
  expectedSourceIds: ["wwc-reading"],
  audience: "teacher",
  jurisdiction: "US",
};

describe("citation grounding eval helpers", () => {
  it("passes when expected sources and cited URLs match the answer sources", async () => {
    const results = await runEvalQuestions({
      questions: [question],
      answerQuestion: async () => ({
        text: [
          "Use explicit instruction.",
          "",
          "## Sources",
          "- [Reading Guide](https://ies.ed.gov/example) — p. 4",
        ].join("\n"),
        sources: [
          {
            sourceId: "wwc-reading",
            sourceUrl: "https://ies.ed.gov/example",
            pageNumber: 4,
          },
        ],
      }),
    });

    expect(results[0].evaluation).toMatchObject({
      passed: true,
      hasSourcesHeading: true,
      missingExpectedSourceIds: [],
      fabricatedUrls: [],
    });
  });

  it("flags missing expected source ids and fabricated citation URLs", () => {
    const evaluation = evaluateAnswerCitations(question, {
      text: [
        "Use explicit instruction.",
        "",
        "## Sources",
        "- [Unsupported](https://example.com/fabricated) — p. 99",
      ].join("\n"),
      sources: [
        {
          sourceId: "different-source",
          sourceUrl: "https://ies.ed.gov/example",
          pageNumber: 4,
        },
      ],
    });

    expect(evaluation.passed).toBe(false);
    expect(evaluation.missingExpectedSourceIds).toEqual(["wwc-reading"]);
    expect(evaluation.fabricatedUrls).toEqual([
      "https://example.com/fabricated",
    ]);
  });

  it("requires a Sources heading", () => {
    const evaluation = evaluateAnswerCitations(question, {
      text: "[Reading Guide](https://ies.ed.gov/example)",
      sources: [
        {
          sourceId: "wwc-reading",
          sourceUrl: "https://ies.ed.gov/example",
          pageNumber: 4,
        },
      ],
    });

    expect(evaluation.passed).toBe(false);
    expect(evaluation.hasSourcesHeading).toBe(false);
  });
});
