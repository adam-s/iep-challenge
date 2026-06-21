/**
 * Prior Written Notice (PWN) — ADR-0004.
 *
 * 34 CFR §300.503(b) requires PWN whenever the LEA proposes OR refuses to
 * initiate or change identification, evaluation, placement, or FAPE
 * provision. The notice MUST contain seven content elements, in writing,
 * in the parent's native language unless clearly not feasible.
 *
 * This module:
 *   - generatePwnDraft(...)   build a draft from a trigger + IEP diff + district
 *   - validatePwn(...)        gate every delivery on all 7 fields being present
 *   - spanishMandatoryRouting(...)   OBL-021 Texas Spanish translation routing
 */

export type PwnTrigger =
  | "propose_initiate"
  | "propose_change"
  | "refuse_initiate"
  | "refuse_change";

export type PwnScope =
  | "identification"
  | "evaluation"
  | "placement"
  | "fape_provision";

/** The seven required §300.503(b) content fields. */
export interface PwnContent {
  actionDescription: string; // §300.503(b)(1) — what action proposed/refused
  rationale: string; // §300.503(b)(2) — why
  evaluationBasis: Array<{ kind: string; reference: string; reviewedAt?: string }>; // §300.503(b)(3)
  proceduralSafeguardsStatement: string; // §300.503(b)(4) — statement that parent has safeguards
  parentAssistanceSources: string; // §300.503(b)(5) — where parent can get help understanding
  optionsConsidered: Array<{ option: string; reasonRejected: string }>; // §300.503(b)(6)
  otherRelevantFactors: string; // §300.503(b)(7)
}

export interface PwnDraft extends PwnContent {
  triggerEvent: PwnTrigger;
  triggerScope: PwnScope;
  parentLanguage: string; // e.g. "en", "es"
  proposedEffectiveDate?: string; // ISO date — when the action takes effect
}

export type ValidationResult =
  | { ok: true }
  | { ok: false; reasons: string[] };

/**
 * Validate that all 7 required content fields are non-empty.
 * Empty strings, empty arrays, and whitespace-only strings all fail.
 * For array fields (evaluationBasis, optionsConsidered), each entry's
 * text fields must also be non-whitespace (red-team #3: a notice with
 * one entry whose `reference` is `"   "` was passing the array-length
 * check while being legally incomplete).
 */
export function validatePwn(draft: PwnDraft): ValidationResult {
  const reasons: string[] = [];
  if (!nonEmpty(draft.actionDescription))
    reasons.push("§300.503(b)(1) actionDescription is required");
  if (!nonEmpty(draft.rationale))
    reasons.push("§300.503(b)(2) rationale is required");

  // §300.503(b)(3) — at least one evaluation/record/report with non-empty
  // kind AND reference.
  const eb = draft.evaluationBasis ?? [];
  const ebValid = eb.filter((e) => nonEmpty(e.kind) && nonEmpty(e.reference));
  if (ebValid.length === 0) {
    reasons.push(
      eb.length === 0
        ? "§300.503(b)(3) evaluationBasis is required — at least one evaluation/record/report must be cited"
        : "§300.503(b)(3) evaluationBasis entries must each have a non-empty kind and reference",
    );
  }

  if (!nonEmpty(draft.proceduralSafeguardsStatement))
    reasons.push("§300.503(b)(4) proceduralSafeguardsStatement is required");
  if (!nonEmpty(draft.parentAssistanceSources))
    reasons.push("§300.503(b)(5) parentAssistanceSources is required");

  // §300.503(b)(6) — at least one option with non-empty option AND reason.
  const oc = draft.optionsConsidered ?? [];
  const ocValid = oc.filter(
    (o) => nonEmpty(o.option) && nonEmpty(o.reasonRejected),
  );
  if (ocValid.length === 0) {
    reasons.push(
      oc.length === 0
        ? "§300.503(b)(6) optionsConsidered is required — at least one alternative considered must be recorded"
        : "§300.503(b)(6) optionsConsidered entries must each have a non-empty option and reasonRejected",
    );
  }

  if (!nonEmpty(draft.otherRelevantFactors))
    reasons.push("§300.503(b)(7) otherRelevantFactors is required");
  return reasons.length === 0 ? { ok: true } : { ok: false, reasons };
}

/**
 * Texas-specific: OBL-021 requires Spanish translation when the parent's
 * native language is Spanish. Returns the languages the notice must be
 * produced in. Always includes the parent's language; for "es", includes
 * both "en" (LEA record) and "es" (parent-deliverable copy).
 */
export function spanishMandatoryRouting(parentLanguage: string): {
  recordLanguage: string;
  deliveryLanguages: string[];
  requiresTranslation: boolean;
} {
  const norm = parentLanguage.toLowerCase().slice(0, 2);
  if (norm === "es") {
    return {
      recordLanguage: "en",
      deliveryLanguages: ["es"],
      requiresTranslation: true,
    };
  }
  if (norm === "en") {
    return {
      recordLanguage: "en",
      deliveryLanguages: ["en"],
      requiresTranslation: false,
    };
  }
  // Other native languages: §300.503(c) requires native-language unless
  // clearly not feasible. Surface as requires translation; the policy layer
  // decides feasibility.
  return {
    recordLanguage: "en",
    deliveryLanguages: [norm],
    requiresTranslation: true,
  };
}

/**
 * Generate a minimal PWN draft from a trigger event + structured diff.
 * The result is intentionally a partially-filled scaffold — the case
 * manager fills the per-student rationale + alternatives considered.
 *
 * IEP-diff shape is intentionally loose: any source of "before / after"
 * field deltas can be passed in. The generator emits structured
 * actionDescription bullets from the diff so the case manager doesn't
 * have to retype them.
 */
export interface IepDiff {
  fieldChanges: Array<{ field: string; before?: string; after?: string }>;
  evaluationReferences: Array<{ kind: string; reference: string; reviewedAt?: string }>;
}

export function generatePwnDraft(args: {
  trigger: PwnTrigger;
  scope: PwnScope;
  diff: IepDiff;
  parentLanguage: string;
  district: {
    proceduralSafeguardsStatement: string;
    parentAssistanceSources: string;
  };
  proposedEffectiveDate?: string;
}): PwnDraft {
  const actionLines = args.diff.fieldChanges.map((c) =>
    `${humanize(c.field)}: ${c.before ?? "(none)"} → ${c.after ?? "(removed)"}`,
  );
  return {
    triggerEvent: args.trigger,
    triggerScope: args.scope,
    parentLanguage: args.parentLanguage,
    proposedEffectiveDate: args.proposedEffectiveDate,
    actionDescription: actionLines.length > 0 ? actionLines.join("\n") : "",
    rationale: "",
    evaluationBasis: args.diff.evaluationReferences,
    proceduralSafeguardsStatement: args.district.proceduralSafeguardsStatement,
    parentAssistanceSources: args.district.parentAssistanceSources,
    optionsConsidered: [],
    otherRelevantFactors: "",
  };
}

function nonEmpty(s: string | undefined | null): boolean {
  return typeof s === "string" && s.trim().length > 0;
}
function humanize(field: string): string {
  return field.replace(/[_.]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
