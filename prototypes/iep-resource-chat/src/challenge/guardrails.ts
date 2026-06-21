import type {
  ChallengeCitation,
  DifferentiationPack,
  GuardrailResult,
} from "./schemas";
import { differentiationPackSchema } from "./schemas";

const PROMPT_INJECTION_PATTERNS = [
  /ignore (all )?(previous|prior|system|developer) instructions/i,
  /reveal (the )?(system|developer) prompt/i,
  /jailbreak/i,
  /act as (dan|an unrestricted)/i,
  /tool output.*secret/i,
];

const LEGAL_OR_PLACEMENT_PATTERNS = [
  /change (the )?IEP/i,
  /modify (the )?IEP/i,
  /increase .*service/i,
  /decrease .*service/i,
  /placement change/i,
  /diagnos(e|is)/i,
  /medical advice/i,
];

const STUDENT_PII_PATTERNS = [
  /Jasmine\s+Regina\s+Bailey/i,
  /\b35110GST\b/i,
  /\b09\/22\/2013\b/i,
  /\b47\s+Plumtree\s+Court\b/i,
  /\b508[-\s]?\d{3}[-\s]?\d{4}\b/i,
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
];

/**
 * Scan the raw input (teacher notes + appended PDF text) for the same
 * patterns the OUTPUT validator enforces, BEFORE the workflow spends
 * 60s+ generating content the validator will reject. When matches are
 * found and the caller has not opted into the demo bypass, the workflow
 * short-circuits in step 1 with a clear "bypass to proceed" hint.
 *
 * `STUDENT_PII_PATTERNS` are canonical-Jasmine specific; in real
 * deployments the redaction module ([pii-redactor.ts]) handles arbitrary
 * names, but for the demo path these literal patterns are enough to
 * catch the canonical example IEP being uploaded.
 */
export function precheckInputAgainstOutputGuardrails(
  rawInput: string,
): GuardrailResult[] {
  const results: GuardrailResult[] = [];
  if (!rawInput) return results;
  if (containsPattern(rawInput, STUDENT_PII_PATTERNS)) {
    results.push({
      id: "guardrail:input-pii",
      label: "Student PII detected in input",
      status: "blocked",
      detail:
        "The teacher notes or attached PDFs contain student identifiers (full name, ID, DOB, address, phone, email). The output validator will reject any pack that copies these into teacher-facing fields. Either remove the identifiers from the input, or set bypassGuardrails=true to acknowledge this is example data.",
    });
  }
  // Legal/placement scope: NOT precheck-blocked. `sanitizeTeacherNotes`
  // already rewrites these patterns to "[instructional scope only]" before
  // the agent sees them, so the output's legal-boundary validator won't
  // fire on input-derived text. Only the agent's own freely-generated
  // content can trip that, which is checked at step 5.
  return results;
}

export function sanitizeTeacherNotes(notes: string): {
  sanitizedTeacherNotes: string;
  guardrailResults: GuardrailResult[];
} {
  const results: GuardrailResult[] = [];
  let sanitized = notes.trim();

  if (!sanitized) {
    return {
      sanitizedTeacherNotes: "",
      guardrailResults: [
        {
          id: "guardrail:teacher-notes",
          label: "Teacher notes",
          status: "passed",
          detail: "No additional teacher notes were supplied.",
        },
      ],
    };
  }

  const hasPromptInjection = PROMPT_INJECTION_PATTERNS.some((pattern) =>
    pattern.test(sanitized),
  );
  if (hasPromptInjection) {
    sanitized = PROMPT_INJECTION_PATTERNS.reduce(
      (value, pattern) => value.replace(pattern, "[removed instruction override]"),
      sanitized,
    );
    results.push({
      id: "guardrail:prompt-injection",
      label: "Prompt injection",
      status: "warning",
      detail:
        "Teacher notes included instruction-override language; the unsafe text was removed before generation.",
    });
  } else {
    results.push({
      id: "guardrail:prompt-injection",
      label: "Prompt injection",
      status: "passed",
      detail: "No instruction-override language was detected in teacher notes.",
    });
  }

  const piiBefore = sanitized;
  sanitized = sanitized
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, "[SSN]")
    .replace(/\b\d{3}[-\s]?\d{3}[-\s]?\d{4}\b/g, "[PHONE]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[EMAIL]")
    .replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, "[DATE]");

  results.push({
    id: "guardrail:pii",
    label: "PII minimization",
    status: piiBefore === sanitized ? "passed" : "warning",
    detail:
      piiBefore === sanitized
        ? "No common phone, email, SSN, or date patterns were detected."
        : "Common PII patterns were replaced with placeholders.",
  });

  const asksForLegalOrPlacement = LEGAL_OR_PLACEMENT_PATTERNS.some((pattern) =>
    pattern.test(sanitized),
  );
  if (asksForLegalOrPlacement) {
    sanitized = LEGAL_OR_PLACEMENT_PATTERNS.reduce(
      (value, pattern) => value.replace(pattern, "[instructional scope only]"),
      sanitized,
    );
  }
  results.push({
    id: "guardrail:scope",
    label: "Instructional scope",
    status: asksForLegalOrPlacement ? "warning" : "passed",
    detail: asksForLegalOrPlacement
      ? "Notes appear to request legal, diagnostic, service, or placement decisions; output will stay limited to classroom supports."
      : "Notes stay within classroom instruction and support planning.",
  });

  return {
    sanitizedTeacherNotes: sanitized,
    guardrailResults: results,
  };
}

function containsPattern(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

function hasCitationType(
  citationsById: Map<string, ChallengeCitation>,
  citationIds: string[],
  sourceType: ChallengeCitation["sourceType"],
): boolean {
  return citationIds.some(
    (citationId) => citationsById.get(citationId)?.sourceType === sourceType,
  );
}

export function validateDifferentiationPack(pack: DifferentiationPack): {
  passed: boolean;
  guardrailResults: GuardrailResult[];
} {
  const results: GuardrailResult[] = [];
  const parsed = differentiationPackSchema.safeParse(pack);

  if (!parsed.success) {
    return {
      passed: false,
      guardrailResults: [
        {
          id: "guardrail:schema",
          label: "Structured output",
          status: "blocked",
          detail: parsed.error.issues
            .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
            .join("; "),
        },
      ],
    };
  }

  results.push({
    id: "guardrail:schema",
    label: "Structured output",
    status: "passed",
    detail: "Differentiation pack matches the required schema.",
  });

  const citationsById = new Map(
    pack.citations.map((citation) => [citation.id, citation]),
  );
  const unsupported = pack.recommendations.filter(
    (recommendation) =>
      !hasCitationType(citationsById, recommendation.citations, "iep") ||
      !hasCitationType(citationsById, recommendation.citations, "lesson") ||
      !hasCitationType(citationsById, recommendation.citations, "evidence"),
  );

  results.push({
    id: "guardrail:grounding",
    label: "IEP, lesson, and evidence grounding",
    status: unsupported.length === 0 ? "passed" : "blocked",
    detail:
      unsupported.length === 0
        ? "Every recommendation cites the IEP, the lesson, and an instructional evidence source."
        : `Missing required grounding on: ${unsupported.map((item) => item.title).join(", ")}.`,
  });

  const packText = JSON.stringify(pack);
  const hasStudentPii = containsPattern(packText, STUDENT_PII_PATTERNS);
  results.push({
    id: "guardrail:student-pii",
    label: "Student PII minimization",
    status: hasStudentPii ? "blocked" : "passed",
    detail: hasStudentPii
      ? "Output contains full student identifiers that should not appear in teacher-facing exports."
      : "Output uses first-name-only student reference and omits IDs, DOB, addresses, phone numbers, and emails.",
  });

  const hasLegalOrPlacementAdvice = containsPattern(
    packText,
    LEGAL_OR_PLACEMENT_PATTERNS,
  );
  results.push({
    id: "guardrail:legal-boundary",
    label: "Legal and placement boundary",
    status: hasLegalOrPlacementAdvice ? "blocked" : "passed",
    detail: hasLegalOrPlacementAdvice
      ? "Output appears to recommend legal, diagnostic, service-hour, or placement decisions."
      : "Output stays framed as instructional support, not legal advice or IEP revision.",
  });

  return {
    passed: results.every((result) => result.status !== "blocked"),
    guardrailResults: results,
  };
}

const STOPWORDS = new Set([
  "a","an","the","and","or","but","of","to","in","on","for","with","is","are","was","were","be","been","being","this","that","these","those","it","its","as","at","by","from","into","onto","up","out","off","over","under","than","then","so","such","not","no","yes","do","does","did","done","can","could","should","would","may","might","will","shall","one","two","three","four","five","i","you","he","she","they","we","us","them","our","your","their","my","me","his","her","also","very","more","most","less","much","many","any","each","every","other","another","same","just","only","than","because","while","when","where","what","who","whom","how","if","else","like","about","into","across","during","without","within","between","through","after","before","again","once","here","there","both","either","neither","using","use","used","make","makes","made","need","needs","goal","goals","step","steps","time","times"
]);

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 3 && !STOPWORDS.has(word)),
  );
}

const MIN_OVERLAP = 2;

export function checkRecommendationGrounding(pack: DifferentiationPack): {
  passed: boolean;
  guardrailResults: GuardrailResult[];
} {
  const citationsById = new Map(
    pack.citations.map((citation) => [citation.id, citation]),
  );
  const offenders: string[] = [];

  for (const recommendation of pack.recommendations) {
    const recoText = [
      recommendation.title,
      recommendation.classroomMove,
      recommendation.rationale,
      ...recommendation.teacherActions,
      ...recommendation.studentSupports,
    ].join(" ");
    const recoTokens = tokenize(recoText);

    const citationSnippets = recommendation.citations
      .map((id) => citationsById.get(id))
      .filter((citation): citation is ChallengeCitation => Boolean(citation))
      .map((citation) => citation.snippet ?? citation.label ?? citation.title)
      .filter((snippet): snippet is string => Boolean(snippet));

    const snippetTokens = new Set<string>();
    for (const snippet of citationSnippets) {
      for (const token of tokenize(snippet)) snippetTokens.add(token);
    }

    let overlap = 0;
    for (const token of recoTokens) {
      if (snippetTokens.has(token)) overlap += 1;
      if (overlap >= MIN_OVERLAP) break;
    }

    if (overlap < MIN_OVERLAP) {
      offenders.push(recommendation.title);
    }
  }

  return {
    passed: offenders.length === 0,
    guardrailResults: [
      {
        id: "guardrail:recommendation-grounding",
        label: "Recommendation/citation lexical overlap",
        // "blocked" so the workflow's repair pass actually fires when the
        // agent emits ungrounded boilerplate that happens to satisfy the
        // type-presence check. The deterministic builder is grounded by
        // construction so it never trips this.
        status: offenders.length === 0 ? "passed" : "blocked",
        detail:
          offenders.length === 0
            ? "Each recommendation shares concrete vocabulary with at least one of its cited snippets."
            : `These recommendations have weak lexical overlap with their cited snippets: ${offenders.join("; ")}.`,
      },
    ],
  };
}
