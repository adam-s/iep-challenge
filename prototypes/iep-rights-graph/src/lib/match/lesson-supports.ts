/**
 * Deterministic lesson-demand → support matcher.
 *
 * Pure function. No LLM. Given a lesson's demand tags and a student's
 * support obligations, returns the supports that apply along with the
 * demand that triggered each match and a human-readable rationale.
 *
 * Honors the "deterministic, not autonomous" thesis from
 * docs/deep-research/llm-agent-systems-iep-implementation.md — the matcher
 * surfaces *candidates* with the demand-rationale; the teacher decides
 * what to deliver.
 *
 * Mapping is conservative: a demand kind has a small set of regex patterns;
 * if any pattern matches the support's description (or supportType), the
 * support is surfaced for that demand. The same (support, demand) pair is
 * deduped — but the same support may surface for multiple demands and we
 * want each demand-rationale visible to the teacher.
 */

import type { LessonDemandKind } from "./types";

export type { LessonDemandKind };

export interface MatcherSupport {
  id: string;
  /** Free-text description of the support, e.g. "Extended time (1.5x) on classwork." */
  description: string;
  /** support_type enum value, e.g. "accommodation" | "assistive_technology" */
  supportType?: string;
}

export interface ApplicableSupport {
  support: MatcherSupport;
  demand: LessonDemandKind;
  reason: string;
}

interface PatternRule {
  pattern: RegExp;
  reason: string;
}

const DEMAND_PATTERNS: Record<LessonDemandKind, PatternRule[]> = {
  text_heavy: [
    { pattern: /extended time/i, reason: "Extended time helps process dense text." },
    { pattern: /text[-\s]to[-\s]speech|\bTTS\b|\baudio\b/i, reason: "Audio support reduces decoding load on dense text." },
    { pattern: /pre[-\s]?read|\bpreview\b/i, reason: "Pre-reading reduces cold-start friction in dense text." },
    { pattern: /chunk/i, reason: "Chunked text aids comprehension in heavy reading." },
    { pattern: /highlight|annotat/i, reason: "Highlighting/annotation reduces text-heavy load." },
  ],
  multi_step: [
    { pattern: /chunk|step[-\s]by[-\s]step/i, reason: "Chunked instructions support multi-step work." },
    { pattern: /visual schedule|checklist|graphic organizer/i, reason: "Visual scaffolding tracks multi-step tasks." },
    { pattern: /repeat[-\s]back|check[-\s]for[-\s]understanding/i, reason: "Comprehension checks confirm multi-step direction." },
    { pattern: /written.*instruction|in writing/i, reason: "Written instructions aid multi-step recall." },
  ],
  novel_content: [
    { pattern: /preview|pre[-\s]?teach/i, reason: "Pre-teaching reduces novelty load." },
    { pattern: /front[-\s]?load|\bvocabulary\b/i, reason: "Vocabulary front-loading anchors new content." },
    { pattern: /scaffold/i, reason: "Scaffolding guides exposure to new material." },
    { pattern: /chunk/i, reason: "Chunked introduction prevents novelty overload." },
  ],
  fast_paced: [
    { pattern: /extended time|additional time/i, reason: "Extended time mitigates pacing pressure." },
    { pattern: /reduce.*items|reduced.*work|shorter/i, reason: "Reduced quantity preserves quality at pace." },
    { pattern: /break/i, reason: "Brief breaks help sustain pace." },
  ],
  group_work: [
    { pattern: /peer|partner/i, reason: "Peer pairing structures group participation." },
    { pattern: /assigned.*role|defined.*role/i, reason: "Defined roles support group tasks." },
    { pattern: /small[-\s]group/i, reason: "Small-group setting preferred over whole-class." },
    { pattern: /alternative.*response/i, reason: "Alternative response mode supports group participation." },
  ],
  fine_motor: [
    { pattern: /scribe|alternative.*response|verbal.*response|dictation|speech[-\s]to[-\s]text|\bSTT\b/i, reason: "Alternative response reduces fine-motor load." },
    { pattern: /assistive technology|\bAT\b|keyboarding|typing/i, reason: "AT can replace handwriting demand." },
    { pattern: /enlarged|wider.*line|adapted.*paper/i, reason: "Enlarged or adapted paper reduces fine-motor precision needs." },
  ],
  sustained_attention: [
    { pattern: /\bbreak|movement break/i, reason: "Scheduled breaks support sustained focus." },
    { pattern: /fidget|sensory/i, reason: "Sensory tools support attention regulation." },
    { pattern: /chunk/i, reason: "Chunking prevents attention overload." },
    { pattern: /check[-\s]?in|prompt/i, reason: "Frequent check-ins refresh attention." },
    { pattern: /reduce.*items|shorter/i, reason: "Reduced length matches attention span." },
  ],
  abstract_reasoning: [
    { pattern: /visual|diagram|graphic organizer/i, reason: "Visual representations anchor abstract content." },
    { pattern: /concrete|manipulative/i, reason: "Concrete tools bridge to abstract reasoning." },
    { pattern: /scaffold|stepped/i, reason: "Stepped scaffolding supports abstract tasks." },
    { pattern: /chunk|step[-\s]by[-\s]step/i, reason: "Step-by-step pacing aids abstract reasoning." },
  ],
  oral_response: [
    { pattern: /alternative.*response|written.*option|\bsign\b|\bAAC\b/i, reason: "Alternative response mode for oral tasks." },
    { pattern: /extended time/i, reason: "Extended time supports oral processing." },
    { pattern: /think.*time|wait time|\bpause\b/i, reason: "Wait time supports oral participation." },
  ],
  written_response: [
    { pattern: /scribe|dictation|speech[-\s]to[-\s]text|\bSTT\b/i, reason: "Alternative input reduces writing demand." },
    { pattern: /extended time/i, reason: "Extended time accommodates written-response load." },
    { pattern: /word bank|sentence frame|\bstem\b/i, reason: "Sentence/word scaffolding reduces blank-page burden." },
    { pattern: /reduce|shorter/i, reason: "Shorter response expectation matches written-response capacity." },
    { pattern: /assistive technology|\bAT\b|typing|keyboarding/i, reason: "AT can replace handwriting in written response." },
  ],
};

export interface MatchInput {
  demands: LessonDemandKind[];
  student: {
    id: string;
    supports: MatcherSupport[];
  };
}

/**
 * Returns the cross-product of (lesson demand × student's supports) where
 * any pattern in the demand's rule list matches the support's description
 * or supportType. Each output row is a single (support, demand, reason).
 *
 * Output is stable-ordered: by demand position, then by support id.
 */
export function matchSupportsForLesson(
  input: MatchInput,
): ApplicableSupport[] {
  const out: ApplicableSupport[] = [];
  const seen = new Set<string>();

  for (const demand of input.demands) {
    const rules = DEMAND_PATTERNS[demand];
    if (!rules) continue;
    for (const support of input.student.supports) {
      const haystack = `${support.description} ${support.supportType ?? ""}`;
      for (const rule of rules) {
        if (rule.pattern.test(haystack)) {
          const key = `${support.id}:${demand}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ support, demand, reason: rule.reason });
          break; // one rationale per (support, demand) — first match wins
        }
      }
    }
  }

  return out;
}

/**
 * Convenience: group matches by support so the UI can render
 * "this support applies because: <reason A>, <reason B>, …".
 */
export function groupBySupport(
  matches: ApplicableSupport[],
): Array<{
  support: MatcherSupport;
  triggers: Array<{ demand: LessonDemandKind; reason: string }>;
}> {
  const bySupport = new Map<
    string,
    {
      support: MatcherSupport;
      triggers: Array<{ demand: LessonDemandKind; reason: string }>;
    }
  >();
  for (const m of matches) {
    let row = bySupport.get(m.support.id);
    if (!row) {
      row = { support: m.support, triggers: [] };
      bySupport.set(m.support.id, row);
    }
    row.triggers.push({ demand: m.demand, reason: m.reason });
  }
  return [...bySupport.values()];
}
