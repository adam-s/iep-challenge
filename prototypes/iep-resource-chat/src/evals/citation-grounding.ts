export type EvalQuestion = {
  question: string;
  expectedSourceIds: string[];
  audience: string;
  jurisdiction: string;
  notes?: string | null;
};

export type AnswerSource = {
  sourceId: string;
  sourceUrl: string;
  pageNumber?: number | null;
};

export type EvalAnswer = {
  text: string;
  sources: AnswerSource[];
};

export type CitationEvaluation = {
  passed: boolean;
  hasSourcesHeading: boolean;
  missingExpectedSourceIds: string[];
  fabricatedUrls: string[];
};

const MARKDOWN_URL_PATTERN = /\[[^\]]+\]\((https?:\/\/[^)\s]+)\)/g;

export function extractMarkdownUrls(text: string): string[] {
  return Array.from(text.matchAll(MARKDOWN_URL_PATTERN), (match) => match[1]);
}

export function evaluateAnswerCitations(
  question: EvalQuestion,
  answer: EvalAnswer,
): CitationEvaluation {
  const sourceIds = new Set(answer.sources.map((source) => source.sourceId));
  const sourceUrls = new Set(answer.sources.map((source) => source.sourceUrl));
  const citedUrls = extractMarkdownUrls(answer.text);
  const fabricatedUrls = citedUrls.filter((url) => !sourceUrls.has(url));
  const missingExpectedSourceIds = question.expectedSourceIds.filter(
    (sourceId) => !sourceIds.has(sourceId),
  );
  const hasSourcesHeading = /(^|\n)## Sources(\n|$)/.test(answer.text);

  return {
    passed:
      hasSourcesHeading &&
      missingExpectedSourceIds.length === 0 &&
      fabricatedUrls.length === 0,
    hasSourcesHeading,
    missingExpectedSourceIds,
    fabricatedUrls,
  };
}

export async function runEvalQuestions({
  questions,
  answerQuestion,
}: {
  questions: EvalQuestion[];
  answerQuestion: (question: EvalQuestion) => Promise<EvalAnswer>;
}) {
  const results = [];
  for (const question of questions) {
    const answer = await answerQuestion(question);
    results.push({
      question,
      answer,
      evaluation: evaluateAnswerCitations(question, answer),
    });
  }
  return results;
}
