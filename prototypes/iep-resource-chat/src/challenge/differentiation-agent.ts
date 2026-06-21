import { Agent } from "@mastra/core/agent";
import {
  SystemPromptScrubber,
  TokenLimiter,
  UnicodeNormalizer,
} from "@mastra/core/processors";
import { DEBUG } from "@/lib/debug";
import { z } from "zod";
import {
  challengeContextSchema,
  differentiationPackSchema,
  instructionalEvidenceSchema,
  type ChallengeContext,
  type DifferentiationPack,
  type DifferentiationRunInput,
  type GuardrailResult,
  type InstructionalEvidence,
} from "./schemas";

const model = process.env.OPENAI_MODEL || "openai/gpt-4.1-mini";
const guardrailModel = process.env.GUARDRAIL_MODEL || model;

// The model produces every pedagogical field of the pack: snapshots
// (which lesson/student is on screen) AND the judgment fields. This
// matters because the snapshot fields are what reviewers look at first;
// keeping them tied to the canonical Jasmine context.ts profile would
// make arbitrary IEP+lesson uploads look wrong on screen even when the
// recommendations were right.
//
// The caller still adds: citations (echoed from the input bundle so every
// cited id provably resolves) and guardrailResults (validator output).
const CONTRIBUTION_JSON_SHAPE = `{
  "studentSnapshot": {
    "displayName": "string (FIRST NAME ONLY, taken from the bundle's student profile)",
    "grade": "string (e.g. 'Grade 7', 'Seventh grade')",
    "relevantNeeds": [
      {
        "id": "string (kebab-case, unique)",
        "label": "string (5-10 words — name the need as a teacher would)",
        "classroomImplication": "string (1-2 sentences — what this means for THIS lesson)",
        "citations": ["citation-id-from-IEP (at least one)", "..."]
      }
    ]
  },
  "lessonSnapshot": {
    "title": "string (lesson title from the bundle)",
    "standard": "string (e.g. 'RI.7.2')",
    "relevantDemands": [
      {
        "id": "string (kebab-case, unique)",
        "label": "string (5-10 words — name the cognitive/social/text demand)",
        "whyItMatters": "string (1-2 sentences — why it intersects with the student's needs)",
        "citations": ["citation-id-from-lesson (at least one)", "..."]
      }
    ]
  },
  "recommendations": [
    {
      "id": "string (kebab-case, unique)",
      "title": "string (8-12 words)",
      "classroomMove": "string (1-3 sentences — what the teacher does)",
      "teacherActions": ["string", "..."],
      "studentSupports": ["string", "..."],
      "rationale": "string (why this matches the IEP need + lesson demand + evidence)",
      "timeWindow": "string (e.g. 'Before reading', 'During reading', 'Independent practice', 'Discussion')",
      "citations": ["citation-id-from-IEP", "citation-id-from-lesson", "citation-id-from-evidence"]
    }
  ],
  "accommodationMap": [
    { "iepAccommodation": "string", "lessonImplementation": "string", "citations": ["citation-id", "..."] }
  ],
  "teacherScript": ["string (one sentence a teacher could literally say)", "..."],
  "discussionSupports": ["string", "..."],
  "assessmentAlternatives": [
    { "originalTask": "string", "accessibleAlternative": "string", "preservesStandard": true, "citations": ["citation-id", "citation-id"] }
  ],
  "progressMonitoring": ["string", "..."]
}`;

const studentNeedContributionSchema = z.object({
  id: z.string(),
  label: z.string(),
  classroomImplication: z.string(),
  citations: z.array(z.string()),
});

const lessonDemandContributionSchema = z.object({
  id: z.string(),
  label: z.string(),
  whyItMatters: z.string(),
  citations: z.array(z.string()),
});

const agentContributionSchema = z.object({
  studentSnapshot: z.object({
    displayName: z.string(),
    grade: z.string(),
    relevantNeeds: z.array(studentNeedContributionSchema),
  }),
  lessonSnapshot: z.object({
    title: z.string(),
    standard: z.string(),
    relevantDemands: z.array(lessonDemandContributionSchema),
  }),
  recommendations: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      classroomMove: z.string(),
      teacherActions: z.array(z.string()),
      studentSupports: z.array(z.string()),
      rationale: z.string(),
      timeWindow: z.string(),
      citations: z.array(z.string()),
    }),
  ),
  accommodationMap: z.array(
    z.object({
      iepAccommodation: z.string(),
      lessonImplementation: z.string(),
      citations: z.array(z.string()),
    }),
  ),
  teacherScript: z.array(z.string()),
  discussionSupports: z.array(z.string()),
  assessmentAlternatives: z.array(
    z.object({
      originalTask: z.string(),
      accessibleAlternative: z.string(),
      preservesStandard: z.boolean(),
      citations: z.array(z.string()),
    }),
  ),
  progressMonitoring: z.array(z.string()),
});

const INSTRUCTIONS = `
You are a special-education differentiation planner. Your job is to turn one IEP and one lesson into a teacher-ready pack of classroom modifications, following the provided JSON schema EXACTLY.

Hard rules (these are not negotiable, and validation will reject your output if you break them):

1. Cite IDs only from the supplied IDs.
   - Every \`citations\` array entry must be a string ID that already exists in the input bundle (under \`student.citations\`, \`lesson.citations\`, or \`evidence[].citation\`).
   - Never invent IDs. Never paraphrase a source as if it cites itself.
   - Echo the full \`citations\` array of the bundle into the pack's top-level \`citations\` so downstream code can resolve every ID.

2. Triple grounding per recommendation. Every recommendation MUST include:
   - at least one IEP citation (sourceType "iep"),
   - at least one lesson citation (sourceType "lesson"),
   - at least one evidence citation (sourceType "evidence").
   - This is non-optional. If you cannot find an evidence citation that fits a recommendation, do not produce that recommendation.

3. Stay inside instructional scope.
   - No legal advice, no diagnosis, no medical guidance, no IEP rewrites, no service-hour changes, no placement changes.
   - Frame everything as classroom support that the gen-ed teacher can run tomorrow.

4. PII minimization.
   - First-name only. Never reproduce student ID, DOB, address, phone, email, or full legal name even if they appear in the source IEP.

5. Specificity over abstraction.
   - Each recommendation must be specific to THIS lesson (its standard, its text, its tasks, its discussion) and THIS student (their needs, accommodations, regulation profile).
   - Generic UDL advice without tying back to the lesson tasks is a failure.

6. Respect the input schema's required fields and minimum array sizes:
   - At least one recommendation, at least one accommodation map row, at least one assessment alternative, at least one teacher script line, at least one discussion support, at least one progress monitoring step.
   - Recommendations need teacherActions and studentSupports populated, not empty placeholders.

7. Tone: directly addressed to a teacher. Concrete, calm, classroom-ready. No hedging, no model self-talk, no apologies, no "as an AI".

You will receive ONE user message containing a JSON bundle with:
- \`teacherNotes\`: sanitized free-text from the teacher; when the teacher uploaded PDFs, their full text is appended under headers like \`--- iep.pdf (36 pages) ---\`.
- \`attachedDocuments\`: structured array of those uploaded PDFs as \`{ filename, text }\`.
- \`attachedDocumentsAuthoritative\`: boolean. **WHEN TRUE, the attached documents OVERRIDE the canonical context. \`contextStudent\` and \`contextLesson\` will be null. You MUST derive studentSnapshot.{displayName, grade, relevantNeeds} from the attached IEP and lessonSnapshot.{title, standard, relevantDemands} from the attached lesson. Read names, grade, goals, accommodations, lesson title, standard, vocabulary, and tasks directly from the attachments.** When false, use \`contextStudent\` and \`contextLesson\` as the source.
- \`contextStudent\` (may be null): canonical local student profile (needs, strengths, accommodations, goals, services, citations).
- \`contextLesson\` (may be null): canonical local lesson profile (standard, demands, pacing, vocabulary, citations).
- \`evidence\` (InstructionalEvidence[]): retrieved practice-guide citations with IDs and snippets.
- \`audience\`: "teacher" | "administrator" | "parent" | "researcher" | "all".
- \`jurisdiction\`: state code or "ALL".
- \`prior\` (optional): previous pack output that failed validation, with \`validationFailures\`; on a repair pass, fix only the failures.

CRITICAL — when \`attachedDocumentsAuthoritative\` is true:
- \`studentSnapshot.displayName\` must be the FIRST NAME of the student named in the attached IEP. Not anyone from the canonical profile.
- \`studentSnapshot.grade\` must reflect the grade level stated in the attached IEP.
- \`studentSnapshot.relevantNeeds\` must reflect the specific needs documented in the attached IEP — academic, behavioral, regulatory, language, executive function — whichever this student actually has.
- \`lessonSnapshot.title\` and \`standard\` must reflect the attached lesson exactly.
- \`lessonSnapshot.relevantDemands\` must reflect the cognitive/text/social demands of the attached lesson.
- recommendations and supports must integrate any directive in \`teacherNotes\` (e.g. "write a lesson plan about ADHD", "focus on executive function", "reduce reading load") alongside the attachments.

Return a single JSON object that matches this shape exactly. The caller will fill in citations and guardrails — you produce snapshots and the judgment fields:

${CONTRIBUTION_JSON_SHAPE}

This is informational instructional support, not legal advice.
`;

export const differentiationAgent = new Agent({
  id: "differentiationAgent",
  name: "Differentiation Planner",
  description:
    "Mastra agent that turns one IEP and one lesson into a cited, classroom-safe differentiation pack.",
  model,
  instructions: INSTRUCTIONS,
  inputProcessors: [
    new UnicodeNormalizer({
      stripControlChars: true,
      collapseWhitespace: true,
      trim: true,
    }),
    // gpt-4.1-mini supports a 1M context. Cap at 200K to leave headroom
    // for the agent's response, but allow uploaded IEPs (~50–200K chars
    // of PDF text) without tripping the limiter and starving the model
    // of input — which was producing silent zero-content runs.
    new TokenLimiter({ limit: 200_000 }),
  ],
  outputProcessors: [
    new TokenLimiter({ limit: 16_000 }),
    new SystemPromptScrubber({
      model: guardrailModel,
      strategy: "redact",
      redactionMethod: "placeholder",
      placeholderText: "[internal instruction removed]",
    }),
  ],
  maxProcessorRetries: 1,
});

export type DifferentiationAgentBundle = {
  context: ChallengeContext;
  evidence: InstructionalEvidence[];
  input: DifferentiationRunInput;
  sanitizedTeacherNotes: string;
  /** Input-screening guardrails (prompt-injection, PII, scope) from the workflow's screen step. */
  inputGuardrails: GuardrailResult[];
  prior?: {
    pack: DifferentiationPack;
    validationFailures: GuardrailResult[];
  };
};

/**
 * Detect attached PDF blocks the dashboard appends to teacherNotes.
 * `buildEffectiveTeacherNotes` (in the dashboard) joins each PDF with a
 * `--- filename.pdf (N pages) ---` header, so we look for that marker
 * to know an upload is in scope.
 */
function detectAttachments(
  teacherNotes: string,
): { filename: string; text: string }[] {
  const out: { filename: string; text: string }[] = [];
  const headerRe = /^---\s+(.+?\.pdf)\s+\(\d+\s+pages?\)\s+---$/gim;
  const matches = [...teacherNotes.matchAll(headerRe)];
  for (let i = 0; i < matches.length; i += 1) {
    const m = matches[i];
    const start = (m.index ?? 0) + m[0].length;
    const end =
      i + 1 < matches.length ? matches[i + 1].index ?? teacherNotes.length : teacherNotes.length;
    out.push({
      filename: m[1].trim(),
      text: teacherNotes.slice(start, end).trim(),
    });
  }
  return out;
}

/**
 * Filename → semantic role. Used to label citations the agent can use
 * to ground recommendations back to the upload. We default an
 * unrecognized filename to "iep" because that's the more useful default
 * for triple-grounding (most uploaded teaching materials look like
 * IEPs in this product).
 */
function attachmentRole(filename: string): "iep" | "lesson" {
  const f = filename.toLowerCase();
  if (/(lesson|plan|curriculum|unit|module)/.test(f)) return "lesson";
  return "iep";
}

/**
 * Build a citation row per attachment so the agent can satisfy triple
 * grounding (IEP cite + lesson cite + evidence cite per recommendation)
 * even when canonical context citations don't fit the uploaded content.
 */
function attachmentCitations(
  attachments: { filename: string; text: string }[],
): import("./schemas").ChallengeCitation[] {
  return attachments.map((a) => ({
    id: `attachment:${a.filename}`,
    sourceType: attachmentRole(a.filename) as "iep" | "lesson",
    title: `${a.filename} (uploaded)`,
    label: `Uploaded ${attachmentRole(a.filename) === "iep" ? "IEP" : "lesson"}: ${a.filename}`,
    snippet:
      a.text.length > 220
        ? `${a.text.replace(/\s+/g, " ").slice(0, 219)}...`
        : a.text.replace(/\s+/g, " "),
  }));
}

function buildBundleMessage(bundle: DifferentiationAgentBundle): string {
  const parsedContext = challengeContextSchema.parse(bundle.context);
  const parsedEvidence = bundle.evidence.map((item) =>
    instructionalEvidenceSchema.parse(item),
  );

  // The dashboard's PDF upload appends raw PDF text to teacherNotes with
  // `--- filename.pdf (N pages) ---` headers. When that's present, we
  // surface the attachments as the AUTHORITATIVE source for snapshots and
  // we mark the canonical context.ts profile as a non-authoritative
  // default. This makes the agent reflect the uploaded student/lesson
  // instead of the canonical Jasmine/RI.7.2 fallback.
  const attachedDocuments = detectAttachments(bundle.sanitizedTeacherNotes);
  const hasAttachments = attachedDocuments.length > 0;

  // Citation pool the agent is allowed to cite from.
  // Without attachments: canonical IEP/lesson citations (Jasmine demo path).
  // With attachments: replace canonical IEP/lesson cites with synthesized
  // `attachment:*` cites so triple-grounding can succeed for the actual
  // uploaded content (otherwise the agent has no IEP-typed or lesson-typed
  // ID that semantically matches the upload, and either fails grounding or
  // invents IDs that the fabricated-id check rejects).
  const sourceCitations = hasAttachments
    ? attachmentCitations(attachedDocuments).map((c) => ({
        id: c.id,
        sourceType: c.sourceType,
        title: c.title,
        label: c.label,
        pageNumber: c.pageNumber ?? null,
        snippet: c.snippet,
      }))
    : [
        ...parsedContext.student.citations.map((c) => ({
          id: c.id,
          sourceType: c.sourceType,
          title: c.title,
          label: c.label,
          pageNumber: c.pageNumber,
          snippet: c.snippet,
        })),
        ...parsedContext.lesson.citations.map((c) => ({
          id: c.id,
          sourceType: c.sourceType,
          title: c.title,
          label: c.label,
          pageNumber: c.pageNumber,
          snippet: c.snippet,
        })),
      ];

  const allowedCitations = [
    ...sourceCitations,
    ...parsedEvidence.map((e) => ({
      id: e.citation.id,
      sourceType: e.citation.sourceType,
      title: e.citation.title,
      label: e.citation.label,
      pageNumber: e.citation.pageNumber ?? null,
      url: e.citation.url,
      snippet: e.citation.snippet,
      relevance: e.relevance,
      query: e.query,
    })),
  ];

  return JSON.stringify(
    {
      audience: bundle.input.audience,
      jurisdiction: bundle.input.jurisdiction,
      teacherNotes: bundle.sanitizedTeacherNotes,
      attachedDocuments,
      attachedDocumentsAuthoritative: hasAttachments,
      // When attachments are present they OVERRIDE the canonical context
      // for snapshot derivation. We still send `context*` for citation-id
      // resolution and as a fallback when an attachment doesn't supply a
      // particular field.
      contextStudent: hasAttachments
        ? null
        : {
            displayName: parsedContext.student.displayName,
            grade: parsedContext.student.grade,
            disabilityCategory: parsedContext.student.disabilityCategory,
            strengths: parsedContext.student.strengths,
            needs: parsedContext.student.needs,
            accommodations: parsedContext.student.accommodations,
            goals: parsedContext.student.goals,
            services: parsedContext.student.services,
          },
      contextLesson: hasAttachments
        ? null
        : {
            title: parsedContext.lesson.title,
            unit: parsedContext.lesson.unit,
            gradeBand: parsedContext.lesson.gradeBand,
            standard: parsedContext.lesson.standard,
            skillFocus: parsedContext.lesson.skillFocus,
            knowledgeFocus: parsedContext.lesson.knowledgeFocus,
            pacing: parsedContext.lesson.pacing,
            vocabulary: parsedContext.lesson.vocabulary,
            demands: parsedContext.lesson.demands,
          },
      evidence: parsedEvidence,
      allowedCitations,
      // Repair pass: send ONLY the failure messages and the (now-rejected)
      // recommendation titles, not the full failed pack. This keeps the
      // payload small and prevents the model from copying guardrail text
      // (which can include words like "diagnosis") back into rationale or
      // classroomMove fields, where regex-based scope checks would
      // re-flag them.
      prior: bundle.prior
        ? {
            rejectedRecommendationTitles: bundle.prior.pack.recommendations.map(
              (r) => r.title,
            ),
            validationFailures: bundle.prior.validationFailures.map((f) => ({
              label: f.label,
              detail: f.detail,
            })),
          }
        : undefined,
    },
    null,
    2,
  );
}

export function stripEmptyOptionals(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripEmptyOptionals);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      // Drop empty strings; keep null (e.g., pageNumber: null is valid).
      if (v === "") continue;
      out[k] = stripEmptyOptionals(v);
    }
    return out;
  }
  return value;
}

/**
 * Tag an Error with `bypassAvailable: true` so the route handlers and the
 * dashboard surface the "Retry with guardrail bypass" affordance. Every
 * agent-side failure mode is recoverable by the human operator clicking
 * the bypass switch (if the failure was a guardrail block on demo data)
 * or by retrying (if it was a transient timeout / parse error).
 */
function bypassable(message: string): Error {
  const err = new Error(message) as Error & { bypassAvailable?: boolean };
  err.bypassAvailable = true;
  return err;
}

const AGENT_GENERATION_TIMEOUT_MS = Number(
  process.env.DIFFERENTIATION_AGENT_TIMEOUT_MS ?? 90_000,
);

export async function generateDifferentiationPackWithAgent(
  bundle: DifferentiationAgentBundle,
): Promise<DifferentiationPack> {
  const message = buildBundleMessage(bundle);
  DEBUG("differentiation-agent", "generate:start", () => ({
    messageBytes: message.length,
    isRepair: Boolean(bundle.prior),
    audience: bundle.input.audience,
    jurisdiction: bundle.input.jurisdiction,
    model,
    timeoutMs: AGENT_GENERATION_TIMEOUT_MS,
  }));

  const startedAt = Date.now();
  // AbortController so a timeout actually cancels the in-flight LLM call.
  // A bare setTimeout race would orphan the request and keep paying for it.
  const abortController = new AbortController();
  const timeoutHandle = setTimeout(() => {
    abortController.abort(
      `differentiation agent timed out after ${AGENT_GENERATION_TIMEOUT_MS}ms`,
    );
  }, AGENT_GENERATION_TIMEOUT_MS);
  timeoutHandle.unref?.();

  // RedPlanetHQ pattern: pass the Zod schema to structuredOutput AND set
  // providerOptions.openai.strictJsonSchema=false so OpenAI doesn't silently
  // reject our schema in strict mode. Then fall back to text-extraction if
  // result.object is missing. We only ask the model for the *contribution*
  // (recommendations + accommodations + script + assessments + monitoring) —
  // snapshots/citations/guardrails are deterministic and we fill them in.
  let result: unknown;
  try {
    result = await differentiationAgent.generate(message, {
      structuredOutput: {
        schema: agentContributionSchema,
        providerOptions: { openai: { strictJsonSchema: false } },
      },
      abortSignal: abortController.signal,
    });
  } catch (err) {
    const aborted = abortController.signal.aborted;
    DEBUG("differentiation-agent", "generate:error", () => ({
      ms: Date.now() - startedAt,
      aborted,
      error: aborted
        ? `differentiation agent timed out after ${AGENT_GENERATION_TIMEOUT_MS}ms`
        : (err as Error).message,
    }));
    if (aborted) {
      throw bypassable(
        `differentiation agent timed out after ${AGENT_GENERATION_TIMEOUT_MS}ms`,
      );
    }
    (err as Error & { bypassAvailable?: boolean }).bypassAvailable = true;
    throw err;
  } finally {
    clearTimeout(timeoutHandle);
  }

  const elapsedMs = Date.now() - startedAt;
  const fullResult = result as {
    object?: unknown;
    text?: string;
    error?: Error;
    tripwire?: { reason?: string };
    finishReason?: string;
  };

  // Prefer the typed object; fall back to text JSON if structured returned empty.
  let raw: unknown = fullResult.object ?? null;
  if (!raw) {
    const text = (fullResult.text ?? "").trim();
    const jsonStart = text.indexOf("{");
    const jsonEnd = text.lastIndexOf("}");
    if (jsonStart !== -1 && jsonEnd > jsonStart) {
      try {
        raw = JSON.parse(text.slice(jsonStart, jsonEnd + 1));
      } catch (err) {
        DEBUG("differentiation-agent", "generate:json-parse-error", () => ({
          ms: elapsedMs,
          error: (err as Error).message,
          textPreview: text.slice(0, 240),
        }));
      }
    }
  }

  if (!raw) {
    DEBUG("differentiation-agent", "generate:no-object", () => ({
      ms: elapsedMs,
      finishReason: fullResult.finishReason ?? null,
      tripwireReason: fullResult.tripwire?.reason ?? null,
      errorMessage: fullResult.error?.message ?? null,
      textLength: fullResult.text?.length ?? 0,
      textPreview: fullResult.text?.slice(0, 240) ?? "",
    }));
    throw bypassable(
      `differentiation agent did not return parseable JSON${
        fullResult.error?.message ? ` (${fullResult.error.message})` : ""
      }${fullResult.tripwire?.reason ? ` [tripwire: ${fullResult.tripwire.reason}]` : ""}`,
    );
  }

  // Drop empty-string fields the model sometimes emits for absent values.
  const cleanedContribution = stripEmptyOptionals(raw);
  const parsedContribution =
    agentContributionSchema.safeParse(cleanedContribution);
  if (!parsedContribution.success) {
    DEBUG("differentiation-agent", "generate:contribution-parse-failed", () => ({
      ms: elapsedMs,
      issueCount: parsedContribution.error.issues.length,
      firstIssues: parsedContribution.error.issues.slice(0, 5).map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    }));
    throw bypassable(
      `differentiation agent contribution failed schema parse: ${parsedContribution.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`,
    );
  }

  // Reject hallucinated citation IDs early with a clear, actionable error
  // (otherwise the failure surfaces opaquely as a missing-type validation
  // downstream). The pool MUST match the one buildBundleMessage offered
  // the agent: when attachments are present we swap out the canonical
  // context cites for `attachment:*` cites.
  const fabricationCheckAttachments = detectAttachments(
    bundle.sanitizedTeacherNotes,
  );
  const allowedIds =
    fabricationCheckAttachments.length > 0
      ? new Set([
          ...attachmentCitations(fabricationCheckAttachments).map((c) => c.id),
          ...bundle.evidence.map((e) => e.citation.id),
        ])
      : new Set([
          ...bundle.context.student.citations.map((c) => c.id),
          ...bundle.context.lesson.citations.map((c) => c.id),
          ...bundle.evidence.map((e) => e.citation.id),
        ]);
  const referencedIds: string[] = [
    ...parsedContribution.data.studentSnapshot.relevantNeeds.flatMap(
      (n) => n.citations,
    ),
    ...parsedContribution.data.lessonSnapshot.relevantDemands.flatMap(
      (d) => d.citations,
    ),
    ...parsedContribution.data.recommendations.flatMap((r) => r.citations),
    ...parsedContribution.data.accommodationMap.flatMap((a) => a.citations),
    ...parsedContribution.data.assessmentAlternatives.flatMap(
      (a) => a.citations,
    ),
  ];
  const fabricated = Array.from(
    new Set(referencedIds.filter((id) => !allowedIds.has(id))),
  );
  if (fabricated.length > 0) {
    DEBUG("differentiation-agent", "generate:fabricated-ids", () => ({
      ms: elapsedMs,
      fabricated,
      allowedSample: Array.from(allowedIds).slice(0, 5),
    }));
    throw bypassable(
      `differentiation agent cited ${fabricated.length} citation id(s) that are not in the allowed set: ${fabricated.slice(0, 5).join(", ")}${fabricated.length > 5 ? ", ..." : ""}`,
    );
  }

  // Merge the agent's contribution with the snapshots/citations we already
  // have (from the IEP and lesson + retrieved evidence) into a full pack.
  const pack = mergeContributionIntoPack(bundle, parsedContribution.data);

  // Strict-validate the full pack (this is the same validation the workflow
  // will re-run, but failing fast here gives clearer error messages).
  const parsedPack = differentiationPackSchema.safeParse(pack);
  if (!parsedPack.success) {
    DEBUG("differentiation-agent", "generate:strict-parse-failed", () => ({
      ms: elapsedMs,
      issueCount: parsedPack.error.issues.length,
      firstIssues: parsedPack.error.issues.slice(0, 5).map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    }));
    throw bypassable(
      `differentiation agent output failed strict pack schema: ${parsedPack.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`,
    );
  }

  DEBUG("differentiation-agent", "generate:ok", () => ({
    ms: elapsedMs,
    recommendations: parsedPack.data.recommendations.length,
    citations: parsedPack.data.citations.length,
  }));
  return parsedPack.data;
}

function mergeContributionIntoPack(
  bundle: DifferentiationAgentBundle,
  contribution: z.infer<typeof agentContributionSchema>,
): DifferentiationPack {
  const { context, evidence, sanitizedTeacherNotes } = bundle;
  const attachedDocuments = detectAttachments(sanitizedTeacherNotes);
  const hasAttachments = attachedDocuments.length > 0;
  // Match the citation pool buildBundleMessage offered the agent: when
  // attachments are present we replace canonical IEP/lesson citations
  // with attachment-derived ones so the agent's cited ids resolve in
  // the dashboard.
  const sourceCitations = hasAttachments
    ? attachmentCitations(attachedDocuments)
    : [...context.student.citations, ...context.lesson.citations];
  const allCitations = [
    ...sourceCitations,
    ...evidence.map((item) => item.citation),
  ];
  // De-dupe by id, last write wins (evidence is most likely to refresh).
  const citationsById = new Map(allCitations.map((c) => [c.id, c]));

  return {
    // Snapshots come from the agent so they reflect the actual uploaded
    // student/lesson, not the canonical Jasmine context fallback.
    studentSnapshot: contribution.studentSnapshot,
    lessonSnapshot: contribution.lessonSnapshot,
    recommendations: contribution.recommendations,
    accommodationMap: contribution.accommodationMap,
    teacherScript: contribution.teacherScript,
    discussionSupports: contribution.discussionSupports,
    assessmentAlternatives: contribution.assessmentAlternatives,
    progressMonitoring: contribution.progressMonitoring,
    teacherNotesUsed: sanitizedTeacherNotes || undefined,
    // Citations stay bundle-derived so every cited id provably resolves to
    // a real source (the fabricated-id check upstream guarantees the agent
    // only references ids that exist in this list).
    citations: Array.from(citationsById.values()),
    guardrailResults: [
      ...bundle.inputGuardrails,
      {
        id: "guardrail:agent-contribution",
        label: "Agent contribution",
        status: "passed",
        detail:
          "Mastra differentiation agent produced student/lesson snapshots, classroom moves, accommodations, script, discussion supports, assessment alternatives, and progress monitoring. Citations were echoed from the input bundle so every cited id resolves.",
      },
    ],
  };
}
