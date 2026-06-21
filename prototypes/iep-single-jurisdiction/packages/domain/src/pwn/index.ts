// Prior Written Notice (PWN) domain logic. Lifted from
// prototypes/iep-case-management/src/lib/pwn — pure, no I/O, safe to
// import in client components.
//
// 34 CFR §300.503(b) requires PWN whenever the LEA proposes OR refuses
// to initiate or change identification, evaluation, placement, or FAPE
// provision. The notice MUST contain seven content elements, in writing,
// in the parent's native language unless clearly not feasible.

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

export interface PwnContent {
  actionDescription: string;
  rationale: string;
  evaluationBasis: Array<{
    kind: string;
    reference: string;
    reviewedAt?: string;
  }>;
  proceduralSafeguardsStatement: string;
  parentAssistanceSources: string;
  optionsConsidered: Array<{ option: string; reasonRejected: string }>;
  otherRelevantFactors: string;
}

export interface PwnDraft extends PwnContent {
  triggerEvent: PwnTrigger;
  triggerScope: PwnScope;
  parentLanguage: string;
  proposedEffectiveDate?: string;
}

export type PwnValidationResult =
  | { ok: true }
  | { ok: false; reasons: string[] };

export function validatePwn(draft: PwnDraft): PwnValidationResult {
  const reasons: string[] = [];
  if (!nonEmpty(draft.actionDescription))
    reasons.push("§300.503(b)(1) actionDescription is required");
  if (!nonEmpty(draft.rationale))
    reasons.push("§300.503(b)(2) rationale is required");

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

// OBL-021 routing: parent's native language must receive a deliverable
// copy; English remains the LEA record. Non-en non-es languages return
// requiresTranslation=true and the policy layer decides feasibility per
// §300.503(c).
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
  return {
    recordLanguage: "en",
    deliveryLanguages: [norm],
    requiresTranslation: true,
  };
}

export const TRIGGER_LABEL: Record<PwnTrigger, string> = {
  propose_initiate: "Propose to initiate",
  propose_change: "Propose to change",
  refuse_initiate: "Refuse to initiate",
  refuse_change: "Refuse to change",
};

export const SCOPE_LABEL: Record<PwnScope, string> = {
  identification: "Identification",
  evaluation: "Evaluation",
  placement: "Placement",
  fape_provision: "FAPE provision",
};

// Plain-language renderings, paired with TRIGGER_LABEL / SCOPE_LABEL.
// Use these on headlines and lede where the surface speaks to the
// reader (case manager, parent) rather than restating the legal verb.
// The legal labels above stay for compliance text, audit summaries,
// and the printed PWN packet.
export const TRIGGER_HEADLINE: Record<PwnTrigger, string> = {
  propose_initiate: "Propose to start",
  propose_change: "Propose a change",
  refuse_initiate: "Decline to start",
  refuse_change: "Decline to change",
};

export const SCOPE_PHRASE: Record<PwnScope, string> = {
  identification: "identification",
  evaluation: "evaluation",
  placement: "placement",
  fape_provision: "the services we provide",
};

function nonEmpty(s: string | undefined | null): boolean {
  return typeof s === "string" && s.trim().length > 0;
}

export {
  prefillFromObligation,
  isObligationKind,
  type ObligationKind,
  type PwnPrefill,
} from "./prefill";
export {
  EVALUATION_BASIS_PICKS,
  OPTIONS_CONSIDERED_PICKS,
  type EvaluationBasisPick,
  type OptionConsideredPick,
} from "./vocabulary";
export {
  PWN_DELIVERY_CHANNELS,
  PWN_DELIVERY_CHANNEL_LABEL,
  PWN_STATUS_LABEL,
  PWN_STATUS_ORDER,
  nextPwnStatus,
  pwnMachine,
  validateAcknowledge,
  validateSend,
  type PwnDeliveryChannel,
  type PwnEvent,
  type PwnSnapshot,
  type PwnStatus,
  type PwnTransitionResult,
} from "./machine";
