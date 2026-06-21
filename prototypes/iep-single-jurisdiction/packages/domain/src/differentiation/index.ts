// Differentiation — produce accommodation-aware adaptations of a
// teacher's lesson plan that respect the IEP supports already approved
// by the ARD team.
//
// CRITICAL: this module does not generate teaching content. The IEP
// supports are the source of truth; this module composes them with the
// lesson plan into concrete in-class actions. Every adaptation cites
// the exact support row it came from so a reader can verify nothing
// was invented.
//
// What this module is NOT: an LLM-backed lesson author. The /
// differentiate page is a stub for that future surface; in this build
// it deterministically maps `(lessonPlan × support)` to a small set of
// pre-written action templates per support kind. If/when generative
// content is wired in, it must run *under* the same audit + grounding
// posture as the manual flow here.

export type SupportKind =
  | "accommodation"
  | "supplementary_aid"
  | "modification"
  | "support_for_school_personnel"
  | "assistive_technology";

export interface IepSupportInput {
  id: string;
  supportType: SupportKind;
  description: string;
  settingScope: string | null;
  frequency: string | null;
  conditions: string | null;
}

export interface LessonPlanInput {
  // Free-form teacher-supplied text. We trim and check length only.
  text: string;
  // Optional structured fields the teacher can fill in if they want
  // sharper adaptations. None of these are required.
  subject?: string;
  gradeLevel?: string;
  durationMinutes?: number;
}

export interface AdaptationAction {
  label: string;
  detail: string;
}

export interface SupportAdaptation {
  supportId: string;
  supportType: SupportKind;
  supportDescription: string;
  actions: AdaptationAction[];
}

export interface DifferentiationResult {
  // Metadata about the run, surfaced verbatim on the page so the
  // teacher can audit what was used.
  lessonSummary: {
    excerpt: string;
    subject: string | null;
    gradeLevel: string | null;
    durationMinutes: number | null;
  };
  supportCount: number;
  adaptations: SupportAdaptation[];
  // True when the lesson text is too short to be meaningful; the page
  // surfaces this and asks the teacher to extend.
  needsMoreContext: boolean;
}

const MIN_LESSON_CHARS = 40;
const EXCERPT_CHARS = 240;

// Per-support-kind action templates. These are deterministic strings.
// `{description}` interpolates the support description verbatim;
// `{setting}` and `{frequency}` and `{conditions}` are optional. The
// templates are intentionally generic — they wrap the support text,
// they don't reword or paraphrase it.
const TEMPLATES: Record<SupportKind, AdaptationAction[]> = {
  accommodation: [
    {
      label: "Apply before instruction",
      detail:
        'Set up the accommodation at the start of the lesson — review the support text with the student verbatim so expectations match the IEP: "{description}".',
    },
    {
      label: "Apply during practice",
      detail:
        'During independent / guided practice, hold the accommodation steady: "{description}". Document any deviation in the day\'s notes so progress monitoring stays honest.',
    },
  ],
  supplementary_aid: [
    {
      label: "Provide the aid",
      detail:
        'Stage the supplementary aid before students arrive: "{description}". The aid is available throughout the lesson unless the IEP says otherwise.',
    },
  ],
  modification: [
    {
      label: "Modify the demand, not the content",
      detail:
        'Reduce or alter the expectation per the IEP: "{description}". Keep grade-level content intact; modify what is asked of the student, not what they are exposed to.',
    },
  ],
  support_for_school_personnel: [
    {
      label: "Coordinate with the named support",
      detail:
        'Before the lesson, confirm the named support is ready: "{description}". If they are unavailable, document the gap and proceed with the closest substitute — never silently drop the support.',
    },
  ],
  assistive_technology: [
    {
      label: "Check the device + train-of-thought",
      detail:
        'Confirm the assistive technology is charged, paired, and seated within reach: "{description}". Build in a moment for the student to orient to the device before the first task.',
    },
  ],
};

function interpolate(
  template: string,
  support: IepSupportInput,
): string {
  return template
    .replaceAll("{description}", support.description.trim())
    .replaceAll("{setting}", support.settingScope ?? "all settings")
    .replaceAll("{frequency}", support.frequency ?? "as specified in the IEP")
    .replaceAll(
      "{conditions}",
      support.conditions ?? "per the IEP team's conditions",
    );
}

export function differentiate(
  lesson: LessonPlanInput,
  supports: IepSupportInput[],
): DifferentiationResult {
  const trimmed = lesson.text.trim();
  const excerpt =
    trimmed.length > EXCERPT_CHARS
      ? `${trimmed.slice(0, EXCERPT_CHARS).trim()}…`
      : trimmed;
  const needsMoreContext = trimmed.length < MIN_LESSON_CHARS;

  const adaptations: SupportAdaptation[] = needsMoreContext
    ? []
    : supports.map((s) => {
        // TypeScript ensures `s.supportType` is in the union at compile
        // time, but a future schema migration that adds a new enum
        // value would silently land here. Fall back to the generic
        // accommodation actions rather than crashing on undefined.
        const actions = TEMPLATES[s.supportType] ?? TEMPLATES.accommodation;
        return {
          supportId: s.id,
          supportType: s.supportType,
          supportDescription: s.description,
          actions: actions.map((a) => ({
            label: a.label,
            detail: interpolate(a.detail, s),
          })),
        };
      });

  return {
    lessonSummary: {
      excerpt: needsMoreContext ? trimmed : excerpt,
      subject: lesson.subject?.trim() || null,
      gradeLevel: lesson.gradeLevel?.trim() || null,
      durationMinutes: lesson.durationMinutes ?? null,
    },
    supportCount: supports.length,
    adaptations,
    needsMoreContext,
  };
}
