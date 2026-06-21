// Curated guidance index. Source-of-truth excerpts surfaced to teachers /
// case managers in the dashboard's authoring flows. Each entry uses the
// same shape as iep-resource-chat's `Source` type
// (prototypes/iep-resource-chat/src/components/assistant-ui/sources.tsx) with
// `origin` widened for guidance origins (Texas SPED Support, IRIS, NCII,
// IDEA, CMS Medicaid SBS, ASHA, APTA).
//
// Indexing context is a bare string (e.g. "student.eligibility",
// "goal.criterion") because the dashboard surfaces a slim guidance set per
// surface, not a generic search. Keep entries short — this is a sidebar
// reference, not a knowledge base. Anything longer belongs in a doc, not
// here.

export type GuidanceOrigin =
  | "texas-sped"
  | "iris"
  | "ncii"
  | "idea"
  | "cms"
  | "asha"
  | "apta";

export type Guidance = {
  context: string;
  url: string;
  title: string;
  publisher?: string;
  jurisdiction?: string;
  pages?: number[];
  origin: GuidanceOrigin;
  excerpt: string;
};

export const GUIDANCE: Guidance[] = [
  {
    context: "student.eligibility",
    url: "https://spedsupport.tea.texas.gov/resource-library/administrator-toolkit-sped-and-intervention-101/disability-condition-eligibility-definitions",
    title: "Disability Condition Eligibility Definitions",
    publisher: "Texas SPED Support (TEA)",
    jurisdiction: "TX",
    origin: "texas-sped",
    excerpt:
      "Texas's 14 eligibility-condition labels diverge from federal in two named ways: 'Deaf or Hard of Hearing' replaces 'Auditory Impairment'; 'Emotional Disability' replaces 'Emotional Disturbance.' Use Texas vocabulary in ARD-committee documentation.",
  },
  {
    context: "student.eligibility",
    url: "https://www.ecfr.gov/current/title-34/subtitle-B/chapter-III/part-300/subpart-A/section-300.8",
    title: "34 CFR §300.8 — Child with a disability",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    origin: "idea",
    excerpt:
      "Federal IDEA defines 13 disability categories. State eligibility decisions cannot exclude a child whose impairment adversely affects educational performance — categories are determinations, not labels.",
  },
  {
    context: "student.is_emergent_bilingual",
    url: "https://tea.texas.gov/academics/special-student-populations/english-learner-support",
    title: "Emergent Bilingual / English Learner Support",
    publisher: "TEA",
    jurisdiction: "TX",
    origin: "texas-sped",
    excerpt:
      "Texas Education Code 29 Subch. B mandates 'emergent bilingual' as the replacement for 'English learner' (Sept 2021). EB students with disabilities require both LPAC and ARD coordination; do not use one in place of the other.",
  },
  {
    context: "goal.criterion",
    url: "https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q3/p09/",
    title: "IEP01: Developing High-Quality IEPs (Page 9)",
    publisher: "IRIS Center, Vanderbilt",
    jurisdiction: "US",
    origin: "iris",
    excerpt:
      "Progress monitoring data must be objective and numerical. Subjective teacher observation alone is not appropriate (Rhinebeck Central School District 2003). The criterion next to the goal must be measurable and tied to a known schedule.",
  },
  {
    context: "goal.timeframe",
    url: "https://spedsupport.tea.texas.gov/sites/default/files/2025-02/qa-iep-measurable-annual-goals.pdf",
    title: "Q&A: IEP Measurable Annual Goals",
    publisher: "Texas SPED Support (TEA)",
    jurisdiction: "TX",
    pages: [3, 4],
    origin: "texas-sped",
    excerpt:
      "A measurable annual goal has four critical components: timeframe, conditions, observable behavior, and criterion. Timeframe answers 'by when' — typically 'by the end of the IEP year' or a specified date.",
  },
  {
    context: "goal.conditions",
    url: "https://spedsupport.tea.texas.gov/sites/default/files/2025-02/qa-iep-measurable-annual-goals.pdf",
    title: "Q&A: IEP Measurable Annual Goals",
    publisher: "Texas SPED Support (TEA)",
    jurisdiction: "TX",
    origin: "texas-sped",
    excerpt:
      "Conditions describe the setting, materials, and support level under which the behavior will be observed. 'Given a 4th-grade text on Lexile L' is more measurable than 'in reading class.'",
  },
  {
    context: "goal.observable_behavior",
    url: "https://spedsupport.tea.texas.gov/sites/default/files/2025-02/qa-iep-measurable-annual-goals.pdf",
    title: "Q&A: IEP Measurable Annual Goals",
    publisher: "Texas SPED Support (TEA)",
    jurisdiction: "TX",
    origin: "texas-sped",
    excerpt:
      "Observable behavior must be a verb-led action a third-party observer can record without inference. 'Will identify the main idea' beats 'will understand.'",
  },
  {
    context: "support_obligation",
    url: "https://www.ecfr.gov/current/title-34/subtitle-B/chapter-III/part-300/subpart-D/section-300.320",
    title: "34 CFR §300.320(a)(4) — IEP content: services and supports",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    origin: "idea",
    excerpt:
      "Every IEP must state the special education and related services AND the supplementary aids and services to be provided, plus a statement of program modifications or supports for school personnel.",
  },

  // ----- Goal-builder slot context (one entry per slot for the right-pane
  // GuidancePanel; these are deliberately concise so they fit inside the
  // sticky reference column).
  {
    context: "goal.measurementType",
    url: "https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q3/p09/",
    title: "Measurement type drives the result-input contract",
    publisher: "IRIS Center, Vanderbilt",
    jurisdiction: "US",
    origin: "iris",
    excerpt:
      "Set the measurement type at goal authoring time. Trial-by-trial and percent are the most common; frequency, duration, rate, rubric, and interval cover the remaining IEP goal patterns. Changing this after interactions exist invalidates the historical result columns — version the goal instead.",
  },
  {
    context: "goal.domain",
    url: "https://spedsupport.tea.texas.gov/sites/default/files/2025-02/qa-iep-measurable-annual-goals.pdf",
    title: "Goal domain shapes the supporting capture surface",
    publisher: "Texas SPED Support (TEA)",
    jurisdiction: "TX",
    origin: "texas-sped",
    excerpt:
      "Texas Q&A IEP Goals classifies goals as academic / functional / postsecondary. Internally, this app uses a finer 7-domain split (academic, behavior, communication, motor, SEL, adaptive, transition) so the capture-time UI can branch (e.g., the ABC drawer only shows for behavior goals).",
  },
  {
    context: "goal.statement",
    url: "https://spedsupport.tea.texas.gov/sites/default/files/2025-02/qa-iep-measurable-annual-goals.pdf",
    title: "The composed statement is derived, not authored",
    publisher: "Texas SPED Support (TEA)",
    jurisdiction: "TX",
    origin: "texas-sped",
    excerpt:
      "The four critical components compose into the IEP goal statement. Authoring at the slot level keeps the statement disciplined; the headline `statement` column carries the legacy free-text version for goals that pre-date the slot model.",
  },
];

export function guidanceFor(context: string): Guidance[] {
  return GUIDANCE.filter((g) => g.context === context);
}
