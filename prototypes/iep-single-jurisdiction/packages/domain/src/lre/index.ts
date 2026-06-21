// OBL-027 — LRE harmful-effects analysis. Per 34 CFR §300.116(d), when
// the ARD committee considers placement more restrictive than general
// education, it must consider and document the potentially harmful
// effects, both on the student and on the quality of services. Per TEA
// *Technical Assistance: IEP Development* (July 2020) p. 24, a single
// attestation that "the ARD committee reviewed potential harmful
// effects" is NOT sufficient — the documentation must describe the
// specific potential harmful effects discussed.
//
// The data model enforces specificity by carrying itemized effects
// (per side: student / service-quality), not a single boolean.

export interface HarmfulEffectCategory {
  key: string;
  label: string;
  helper: string;
}

// Common categories the team can pick when itemizing. The list is a
// prompt, not a closed set — the description field carries the
// case-specific detail.
export const HARMFUL_EFFECT_CATEGORIES_STUDENT = [
  {
    key: "peer_isolation",
    label: "Peer isolation",
    helper:
      "Reduced incidental interaction with non-disabled peers (lunch, recess, electives).",
  },
  {
    key: "stigma",
    label: "Stigma / labeling",
    helper:
      "Identification as 'the pull-out kid' affecting self-concept or peer perception.",
  },
  {
    key: "curriculum_access",
    label: "General-curriculum access",
    helper:
      "Reduced exposure to grade-level content / on-grade-level instruction.",
  },
  {
    key: "behavioral_modeling",
    label: "Behavioral modeling",
    helper:
      "Loss of typical-peer behavioral and social-language modeling opportunities.",
  },
  {
    key: "transition_difficulty",
    label: "Transition difficulty",
    helper:
      "Increased difficulty re-entering gen-ed at a later grade or for graduation.",
  },
] as const satisfies ReadonlyArray<HarmfulEffectCategory>;

export const HARMFUL_EFFECT_CATEGORIES_SERVICE = [
  {
    key: "fragmentation",
    label: "Service fragmentation",
    helper:
      "Pull-out causes missed-content gaps the special-ed setting cannot fill.",
  },
  {
    key: "coordination_loss",
    label: "Coordination loss",
    helper:
      "Reduced gen-ed/special-ed teacher communication about daily progress.",
  },
  {
    key: "intensity_tradeoff",
    label: "Intensity tradeoff",
    helper:
      "Smaller pull-out group enables 1:1, but at cost of breadth of exposure.",
  },
  {
    key: "schedule_conflict",
    label: "Schedule conflict",
    helper:
      "Service slot collides with another core class the student would otherwise attend.",
  },
] as const satisfies ReadonlyArray<HarmfulEffectCategory>;

export interface HarmfulEffectItem {
  /** Optional category key to anchor the team's discussion. Free-form
   * descriptions are allowed (kind = "other"). */
  kind: string;
  /** Specific case-relevant detail. The boilerplate-failure mode TEA
   * called out is a non-empty `kind` with an empty `description`; the
   * `isAnalysisSpecific` helper rejects that shape. */
  description: string;
}

// Shape persisted under `ieps.metadata.lreHarmfulEffectsAnalysis`.
export interface LREHarmfulEffectsState {
  /** Free-text description of the more-restrictive placement under
   * consideration (e.g., "pull-out math 4×/week 30 min"). */
  settingConsidered?: string;
  studentEffects: HarmfulEffectItem[];
  serviceQualityEffects: HarmfulEffectItem[];
  /** What the team considered to mitigate the harmful effects (e.g.,
   * push-in for non-core, lunch in gen-ed cafeteria). */
  mitigationsConsidered?: string;
  updatedAt?: string;
  updatedBy?: string;
}

const MIN_DESCRIPTION_LENGTH = 12;

export function isItemSpecific(item: HarmfulEffectItem | undefined): boolean {
  if (!item) return false;
  if (!item.description?.trim()) return false;
  return item.description.trim().length >= MIN_DESCRIPTION_LENGTH;
}

export interface LREHarmfulEffectsCounts {
  studentSpecific: number;
  serviceSpecific: number;
  total: number;
}

export function countSpecificEffects(
  state: LREHarmfulEffectsState | null | undefined,
): LREHarmfulEffectsCounts {
  const student = (state?.studentEffects ?? []).filter(isItemSpecific).length;
  const service = (state?.serviceQualityEffects ?? []).filter(isItemSpecific)
    .length;
  return { studentSpecific: student, serviceSpecific: service, total: student + service };
}

// The boilerplate-failure mode: at least one specific item must exist
// per side (student AND service-quality). Empty descriptions or
// descriptions below MIN_DESCRIPTION_LENGTH don't count.
export function isAnalysisSpecific(
  state: LREHarmfulEffectsState | null | undefined,
): boolean {
  const c = countSpecificEffects(state);
  return c.studentSpecific >= 1 && c.serviceSpecific >= 1;
}
