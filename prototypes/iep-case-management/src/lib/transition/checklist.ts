/**
 * Texas + federal transition-consideration checklists. Source of truth for
 * the `/students/[id]/transition` editor and the `iepVersions.metadata.
 * transitionConsideration` jsonb shape.
 *
 * The 10 Texas issues come from TEC §29.011 (and 19 TAC §89.1055(g)) — the
 * ARD committee must consider them by age 14 and document the consideration
 * in the IEP. The 4 federal domains come from 34 CFR §300.320(b)(1)–(2):
 * appropriate, measurable postsecondary goals based on age-appropriate
 * transition assessments in three required areas (education/training,
 * employment, independent-living skills where appropriate), plus the
 * transition services + course-of-study tying back to those goals.
 *
 * Wording aims at plain-language ARD-team prompts, not direct regulation
 * quotes; the citation field is the load-bearing reference.
 */

export interface TransitionChecklistItem {
  /** Stable kebab-case key. Persisted on iep_versions.metadata. */
  key: string;
  /** Short label rendered as the checkbox text. */
  label: string;
  /** One-sentence prompt — what the ARD team is asked to consider. */
  description: string;
  /** Citation rendered next to the prompt. */
  citation: string;
}

/**
 * TEC §29.011 / 19 TAC §89.1055(g) — ten transition-consideration issues
 * the ARD committee must address by the IEP that takes effect when the
 * student turns 14. Order matches the 19 TAC §89.1055(g) enumeration.
 */
export const TEXAS_TRANSITION_ISSUES = [
  {
    key: "appropriate-student-involvement",
    label: "Appropriate student involvement",
    description: "Has the student been invited to the ARD and supported to participate in their own transition planning?",
    citation: "19 TAC §89.1055(g)(1)",
  },
  {
    key: "parent-family-involvement",
    label: "Parent and family involvement",
    description: "How are the parent/legal guardian (and other family members the student wants involved) participating in transition planning?",
    citation: "19 TAC §89.1055(g)(2)",
  },
  {
    key: "outside-agency-involvement",
    label: "Outside agency involvement (with consent)",
    description: "Have likely post-school agencies (e.g., TWC-VRS, HHSC) been invited with parent consent when their services may be needed?",
    citation: "19 TAC §89.1055(g)(3); 34 CFR §300.321(b)(3)",
  },
  {
    key: "post-secondary-education-options",
    label: "Postsecondary education options",
    description: "What 2-year, 4-year, technical, or continuing-education paths is the student exploring after graduation?",
    citation: "19 TAC §89.1055(g)(4)",
  },
  {
    key: "functional-vocational-evaluation",
    label: "Functional vocational evaluation",
    description: "Is a functional vocational evaluation indicated, and if so what's the plan / status?",
    citation: "19 TAC §89.1055(g)(5)",
  },
  {
    key: "employment-goals-and-objectives",
    label: "Employment goals and objectives",
    description: "What measurable employment goal is the student working toward, and what supported-work / training experiences will reach it?",
    citation: "19 TAC §89.1055(g)(6)",
  },
  {
    key: "supplemental-services-after-public-school",
    label: "Supplemental services after public school",
    description: "What adult / continuing services will the student likely need after exiting public education?",
    citation: "19 TAC §89.1055(g)(7)",
  },
  {
    key: "independent-living-arrangements",
    label: "Independent living arrangements",
    description: "Where and how does the student plan to live as an adult, and what skills/supports are needed to make that real?",
    citation: "19 TAC §89.1055(g)(8)",
  },
  {
    key: "transportation",
    label: "Transportation",
    description: "How will the student get to work, school, and the community as an adult — driving, public transit, paratransit, supports?",
    citation: "19 TAC §89.1055(g)(9)",
  },
  {
    key: "age-of-majority-rights-transfer",
    label: "Transfer of rights at age of majority",
    description: "Has the student (and parent) been informed of the transfer of rights that occurs at age 18 under IDEA and Texas law?",
    citation: "19 TAC §89.1055(g)(10); 34 CFR §300.520",
  },
] as const satisfies ReadonlyArray<TransitionChecklistItem>;

export type TexasTransitionIssueKey =
  (typeof TEXAS_TRANSITION_ISSUES)[number]["key"];

export const TEXAS_TRANSITION_ISSUE_KEYS = TEXAS_TRANSITION_ISSUES.map(
  (i) => i.key,
) as TexasTransitionIssueKey[];

/**
 * 34 CFR §300.320(b)(1)–(2) — measurable postsecondary goals in three required
 * domains, plus the transition services + course-of-study tying back to them.
 * Independent living is required when "appropriate"; we surface it as a fourth
 * domain so the ARD team can mark it not-applicable rather than omit it.
 */
export const FEDERAL_POSTSECONDARY_DOMAINS = [
  {
    key: "education-training",
    label: "Education / training",
    description: "Measurable postsecondary goal for further education or training, based on age-appropriate transition assessment.",
    citation: "34 CFR §300.320(b)(1)",
  },
  {
    key: "employment",
    label: "Employment",
    description: "Measurable postsecondary goal for integrated employment, based on age-appropriate transition assessment.",
    citation: "34 CFR §300.320(b)(1)",
  },
  {
    key: "independent-living",
    label: "Independent living (where appropriate)",
    description: "Measurable postsecondary goal for independent living skills, where appropriate based on the student's needs.",
    citation: "34 CFR §300.320(b)(1)",
  },
  {
    key: "transition-services-course-of-study",
    label: "Transition services + course of study",
    description: "Transition services, including the course of study, needed to assist the student in reaching those postsecondary goals.",
    citation: "34 CFR §300.320(b)(2)",
  },
] as const satisfies ReadonlyArray<TransitionChecklistItem>;

export type FederalPostsecondaryDomainKey =
  (typeof FEDERAL_POSTSECONDARY_DOMAINS)[number]["key"];

export const FEDERAL_POSTSECONDARY_DOMAIN_KEYS = FEDERAL_POSTSECONDARY_DOMAINS.map(
  (d) => d.key,
) as FederalPostsecondaryDomainKey[];

/**
 * Shape persisted under `iep_versions.metadata.transitionConsideration`.
 * Used end-to-end by the API + page + triggers query. No new table.
 */
export interface TransitionConsiderationState {
  texasIssues: Partial<
    Record<
      TexasTransitionIssueKey,
      { considered: boolean; rationale?: string }
    >
  >;
  federalDomains: Partial<
    Record<
      FederalPostsecondaryDomainKey,
      {
        addressed: boolean;
        goalRefs: string[];
        measurableGoal?: string;
      }
    >
  >;
  updatedAt?: string;
  updatedBy?: string;
}

export function isAgeAddressed(state: TransitionConsiderationState | undefined | null): {
  texas: number;
  federal: number;
} {
  if (!state) return { texas: 0, federal: 0 };
  const texas = Object.values(state.texasIssues ?? {}).filter(
    (v): v is { considered: boolean; rationale?: string } =>
      !!v && v.considered === true,
  ).length;
  const federal = Object.values(state.federalDomains ?? {}).filter(
    (v): v is { addressed: boolean; goalRefs: string[]; measurableGoal?: string } =>
      !!v && v.addressed === true,
  ).length;
  return { texas, federal };
}
