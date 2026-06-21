/**
 * Realistic IEP content templates — goals, supports, services, PWN
 * narratives, parent message threads, and case-manager notes.
 *
 * The seed uses these so 70+ students don't share identical prose, while
 * still producing operationally-believable content (SMART goal structure,
 * §300.503(b) PWN field coverage, plain-language family notes).
 *
 * Goals reference Texas Essential Knowledge & Skills (TEKS) for academic
 * domains; behavioral goals follow Crone & Horner functional-behavior
 * conventions. Support phrasing matches TEA's IEP supplement language.
 * Nothing here is taken from an identifiable student or district.
 */

import type { StudentSeed } from "./types";

// ── GOAL TEMPLATES ─────────────────────────────────────────────────────

export interface GoalTemplate {
  domain: string;
  timeframe: string;
  conditions: string;
  behavior: string;
  criterion: string;
  /** Materialized SMART statement; the four components above compose to it. */
  statement: (name: string) => string;
  baseline: string;
  target: string;
  measurementMethod: string;
  reportingCadence: string;
  teksCode?: string;
  promptLevel?: "independent" | "verbal_prompt" | "gestural_prompt" | "model_prompt" | "physical_prompt";
}

export const READING_FLUENCY_GOAL: GoalTemplate = {
  domain: "reading",
  timeframe: "By the end of the IEP year",
  conditions: "given an unfamiliar grade-level passage of 150–250 words",
  behavior: "will read aloud with prosody and accuracy",
  criterion: "at 110 words correct per minute (WCPM) in 4 of 5 weekly probes",
  statement: (name) =>
    `By the end of the IEP year, given an unfamiliar grade-level passage of 150–250 words, ${name} will read aloud with prosody and accuracy at 110 words correct per minute in 4 of 5 weekly probes.`,
  baseline: "82 WCPM on grade-3 fall benchmark (DIBELS 8 ORF)",
  target: "110 WCPM, ≤ 5 errors/min, expressive prosody score ≥ 3",
  measurementMethod: "DIBELS 8 ORF probes, weekly",
  reportingCadence: "9-week progress report",
  teksCode: "110.5(b)(4)(A)",
};

export const READING_COMPREHENSION_GOAL: GoalTemplate = {
  domain: "reading",
  timeframe: "Within 36 instructional weeks",
  conditions: "given a grade-level informational passage and 5 comprehension questions",
  behavior: "will identify central idea + 2 supporting details and answer literal + inferential questions",
  criterion: "with 80% accuracy across 3 consecutive probes",
  statement: (name) =>
    `Within 36 instructional weeks, given a grade-level informational passage and 5 comprehension questions, ${name} will identify the central idea plus two supporting details and answer literal and inferential questions with 80% accuracy across 3 consecutive probes.`,
  baseline: "55% accuracy on grade-7 cold-read comprehension probes (Sep 2025)",
  target: "80% accuracy across 3 consecutive probes",
  measurementMethod: "Curriculum-based maze comprehension, biweekly",
  reportingCadence: "9-week progress report",
  teksCode: "110.23(b)(6)(F)",
};

export const WRITTEN_EXPRESSION_GOAL: GoalTemplate = {
  domain: "written_expression",
  timeframe: "By the annual review",
  conditions: "given a writing prompt, graphic organizer, and 25 minutes",
  behavior: "will produce a multi-paragraph response with topic sentence, 3 supporting details, and conclusion",
  criterion: "scoring 3 of 4 on the district writing rubric in 4 of 5 trials",
  statement: (name) =>
    `By the annual review, given a writing prompt, graphic organizer, and 25 minutes, ${name} will produce a multi-paragraph response with a topic sentence, three supporting details, and a conclusion, scoring 3 of 4 on the district writing rubric in 4 of 5 trials.`,
  baseline: "1 of 4 rubric score on Sep diagnostic; missing topic sentence in 4 of 5 trials",
  target: "3 of 4 rubric score in 4 of 5 trials",
  measurementMethod: "District writing rubric, monthly",
  reportingCadence: "9-week progress report",
  teksCode: "110.6(b)(11)(A)",
};

export const MATH_COMPUTATION_GOAL: GoalTemplate = {
  domain: "mathematics",
  timeframe: "By the end of the IEP year",
  conditions: "given a mixed worksheet of grade-level multi-digit operations",
  behavior: "will solve problems showing each step",
  criterion: "with 85% accuracy in 4 of 5 weekly probes",
  statement: (name) =>
    `By the end of the IEP year, given a mixed worksheet of grade-level multi-digit operations, ${name} will solve problems showing each step, with 85% accuracy in 4 of 5 weekly probes.`,
  baseline: "61% accuracy on Sep fluency probe; loses track of regrouping",
  target: "85% accuracy in 4 of 5 weekly probes",
  measurementMethod: "M-COMP probes, weekly",
  reportingCadence: "9-week progress report",
  teksCode: "111.6(b)(3)(A)",
};

export const MATH_REASONING_GOAL: GoalTemplate = {
  domain: "mathematics",
  timeframe: "Within 36 instructional weeks",
  conditions: "given a 2-step word problem and a problem-solving rubric",
  behavior: "will identify the operation, write an equation, and solve",
  criterion: "with 75% accuracy in 4 of 5 trials, working independently",
  statement: (name) =>
    `Within 36 instructional weeks, given a 2-step word problem and a problem-solving rubric, ${name} will identify the operation, write an equation, and solve with 75% accuracy in 4 of 5 trials, working independently.`,
  baseline: "42% accuracy; defaults to addition regardless of context",
  target: "75% accuracy in 4 of 5 trials",
  measurementMethod: "Curriculum-aligned 2-step word problems, biweekly",
  reportingCadence: "9-week progress report",
  teksCode: "111.7(b)(3)(B)",
  promptLevel: "independent",
};

export const ARTICULATION_GOAL: GoalTemplate = {
  domain: "speech_language",
  timeframe: "By the end of the IEP year",
  conditions: "during structured conversation in the speech-therapy setting",
  behavior: "will produce /r/ in all positions of single words and short phrases",
  criterion: "with 90% accuracy across 3 consecutive sessions",
  statement: (name) =>
    `By the end of the IEP year, during structured conversation in the speech-therapy setting, ${name} will produce /r/ in all positions of single words and short phrases with 90% accuracy across 3 consecutive sessions.`,
  baseline: "50% accuracy on /r/-blend initial; substitutes /w/ at end of multisyllable words",
  target: "90% accuracy across 3 consecutive sessions",
  measurementMethod: "Probe-based articulation data, every session",
  reportingCadence: "9-week progress report",
  promptLevel: "verbal_prompt",
};

export const SOCIAL_COMMUNICATION_GOAL: GoalTemplate = {
  domain: "social_communication",
  timeframe: "By the annual review",
  conditions: "given a structured peer-interaction scenario",
  behavior: "will initiate a topic-appropriate comment, take a conversational turn, and exit gracefully",
  criterion: "in 4 of 5 trials with no more than one verbal prompt",
  statement: (name) =>
    `By the annual review, given a structured peer-interaction scenario, ${name} will initiate a topic-appropriate comment, take a conversational turn, and exit gracefully in 4 of 5 trials with no more than one verbal prompt.`,
  baseline: "1 of 5 trials initiated independently in Sep observation; defaults to repeating prior turn",
  target: "4 of 5 trials with ≤ 1 verbal prompt",
  measurementMethod: "Structured-observation tally, biweekly",
  reportingCadence: "9-week progress report",
  promptLevel: "verbal_prompt",
};

export const SELF_REGULATION_GOAL: GoalTemplate = {
  domain: "behavior",
  timeframe: "By the end of the IEP year",
  conditions: "when presented with a non-preferred academic task",
  behavior: "will use a coping strategy (deep breathing, break card, or quiet space) and return to task within 5 minutes",
  criterion: "in 4 of 5 observed opportunities per week",
  statement: (name) =>
    `By the end of the IEP year, when presented with a non-preferred academic task, ${name} will use a coping strategy (deep breathing, break card, or quiet space) and return to task within 5 minutes, in 4 of 5 observed opportunities per week.`,
  baseline: "Returns to task within 5 min in 1 of 5 opportunities; refusal or work avoidance in remaining 4",
  target: "4 of 5 opportunities; ≤ 1 verbal prompt",
  measurementMethod: "ABC tally + duration data, daily",
  reportingCadence: "9-week progress report",
  promptLevel: "verbal_prompt",
};

export const EXECUTIVE_FUNCTION_GOAL: GoalTemplate = {
  domain: "executive_function",
  timeframe: "Within 36 instructional weeks",
  conditions: "given a multi-step assignment and an assignment planner",
  behavior: "will break the task into steps, estimate time per step, and check off completed steps",
  criterion: "in 4 of 5 assignments, with ≤ 1 teacher check-in",
  statement: (name) =>
    `Within 36 instructional weeks, given a multi-step assignment and an assignment planner, ${name} will break the task into steps, estimate time per step, and check off completed steps in 4 of 5 assignments with ≤ 1 teacher check-in.`,
  baseline: "Starts task without planner in 4 of 5 assignments; runs out of time on long-form work",
  target: "4 of 5 assignments completed using planner, ≤ 1 teacher check-in",
  measurementMethod: "Planner completion + work-sample review, weekly",
  reportingCadence: "9-week progress report",
};

export const FUNCTIONAL_LIFE_GOAL: GoalTemplate = {
  domain: "functional_life_skills",
  timeframe: "By the end of the school year",
  conditions: "in the school cafeteria during lunch",
  behavior: "will use a visual menu to order, pay with prepared cash, and find a seat at the assigned table",
  criterion: "in 4 of 5 trials with no more than one gestural prompt",
  statement: (name) =>
    `By the end of the school year, in the school cafeteria during lunch, ${name} will use a visual menu to order, pay with prepared cash, and find a seat at the assigned table, in 4 of 5 trials with no more than one gestural prompt.`,
  baseline: "Requires hand-over-hand support in 4 of 5 trials; skips greeting at register",
  target: "4 of 5 trials with ≤ 1 gestural prompt",
  measurementMethod: "Task-analytic checklist, weekly",
  reportingCadence: "9-week progress report",
  promptLevel: "gestural_prompt",
};

export const TRANSITION_VOCATIONAL_GOAL: GoalTemplate = {
  domain: "transition",
  timeframe: "By graduation",
  conditions: "in the school store / community-based work site",
  behavior: "will complete a 60-minute job-task rotation (greeting customer, stocking, register support), arriving on time and using a checklist",
  criterion: "in 4 of 5 trials with ≤ 1 supervisor cue",
  statement: (name) =>
    `By graduation, in the school store or community-based work site, ${name} will complete a 60-minute job-task rotation (greeting customer, stocking, register support), arriving on time and using a checklist, in 4 of 5 trials with ≤ 1 supervisor cue.`,
  baseline: "Arrives on time in 2 of 5 trials; skips greeting in 3 of 5 trials",
  target: "4 of 5 trials with ≤ 1 supervisor cue",
  measurementMethod: "Supervisor checklist, every rotation",
  reportingCadence: "9-week progress report",
};

export const GOAL_TEMPLATES: GoalTemplate[] = [
  READING_FLUENCY_GOAL,
  READING_COMPREHENSION_GOAL,
  WRITTEN_EXPRESSION_GOAL,
  MATH_COMPUTATION_GOAL,
  MATH_REASONING_GOAL,
  ARTICULATION_GOAL,
  SOCIAL_COMMUNICATION_GOAL,
  SELF_REGULATION_GOAL,
  EXECUTIVE_FUNCTION_GOAL,
  FUNCTIONAL_LIFE_GOAL,
  TRANSITION_VOCATIONAL_GOAL,
];

// ── SUPPORT TEMPLATES ──────────────────────────────────────────────────

export interface SupportTemplate {
  supportType:
    | "accommodation"
    | "supplementary_aid"
    | "modification"
    | "support_for_school_personnel"
    | "assistive_technology";
  description: string;
  settingScope: string;
  frequency: string;
  conditions: string;
}

export const SUPPORT_TEMPLATES: SupportTemplate[] = [
  {
    supportType: "accommodation",
    description: "Extended time (1.5x) on assignments and assessments lasting more than 30 minutes.",
    settingScope: "all general-education and assessment settings",
    frequency: "as needed; on every qualifying task",
    conditions: "task duration > 30 minutes OR student requests",
  },
  {
    supportType: "accommodation",
    description: "Preferential seating near the front, away from high-traffic doorways.",
    settingScope: "all classroom settings",
    frequency: "continuous",
    conditions: "applies to every section of every period",
  },
  {
    supportType: "accommodation",
    description: "Reduced visual clutter on worksheets — one problem per quadrant, larger spacing.",
    settingScope: "math and science work products",
    frequency: "continuous",
    conditions: "any printed worksheet with more than 4 items",
  },
  {
    supportType: "accommodation",
    description: "Multi-step instructions chunked and presented in writing, with one step revealed at a time.",
    settingScope: "all academic settings",
    frequency: "as needed",
    conditions: "task includes 3+ steps",
  },
  {
    supportType: "accommodation",
    description: "Frequent breaks (2–5 min) every 20 min of sustained work, with quiet-space access.",
    settingScope: "all settings",
    frequency: "every 20 minutes of sustained work",
    conditions: "student request OR teacher observation of escalation",
  },
  {
    supportType: "accommodation",
    description: "Use of a noise-reducing headset during independent work.",
    settingScope: "classroom independent-work blocks",
    frequency: "continuous during independent work",
    conditions: "all sections",
  },
  {
    supportType: "accommodation",
    description: "Oral administration of test directions; clarify on student request.",
    settingScope: "all formal assessments including STAAR",
    frequency: "every assessment",
    conditions: "applies to directions only; not item content",
  },
  {
    supportType: "modification",
    description: "Modified grade-level reading passages: text shortened to 60% of original; vocabulary scaffolded with footnoted definitions.",
    settingScope: "ELA, science, and social-studies independent reading",
    frequency: "continuous",
    conditions: "any passage above student's instructional reading level",
  },
  {
    supportType: "modification",
    description: "Alternate response format on writing assignments — typed, dictated, or graphic-organizer-based in lieu of a handwritten essay.",
    settingScope: "all writing tasks",
    frequency: "continuous",
    conditions: "any task requiring more than 3 sentences of written response",
  },
  {
    supportType: "supplementary_aid",
    description: "Visual schedule of the school day posted at desk; teacher previews transitions.",
    settingScope: "homeroom and classroom transitions",
    frequency: "daily",
    conditions: "applies to all transition points",
  },
  {
    supportType: "supplementary_aid",
    description: "Behavior break card — student presents card to request a 3-minute regulated break in the quiet corner.",
    settingScope: "all classroom settings",
    frequency: "up to 3 times per period",
    conditions: "student-initiated; teacher logs use",
  },
  {
    supportType: "assistive_technology",
    description: "Read-aloud text-to-speech (Read&Write or Microsoft Immersive Reader) on all digital assignments.",
    settingScope: "all digital instructional materials",
    frequency: "continuous",
    conditions: "every digital text",
  },
  {
    supportType: "assistive_technology",
    description: "Word-prediction software on writing tasks longer than 3 sentences.",
    settingScope: "ELA and science writing",
    frequency: "continuous",
    conditions: "task requires more than 3 sentences",
  },
  {
    supportType: "assistive_technology",
    description: "AAC device (LAMP Words for Life) for expressive communication in all settings.",
    settingScope: "all school settings",
    frequency: "continuous",
    conditions: "device available throughout instructional day",
  },
  {
    supportType: "support_for_school_personnel",
    description: "Special-ed teacher consults with gen-ed teacher 15 min weekly on instructional modifications + behavior plan implementation.",
    settingScope: "department / planning periods",
    frequency: "15 min × weekly",
    conditions: "consultation log maintained in case-management system",
  },
];

// ── SERVICE TEMPLATES ──────────────────────────────────────────────────

export interface ServiceTemplate {
  serviceType:
    | "special_education"
    | "speech_language"
    | "occupational_therapy"
    | "physical_therapy"
    | "counseling"
    | "behavioral_support"
    | "other_related_service";
  minutes: number;
  frequency: string;
  location: "pull_out" | "push_in" | "consult" | "self_contained";
  description: string;
}

export const SERVICE_TEMPLATES: ServiceTemplate[] = [
  {
    serviceType: "special_education",
    minutes: 120,
    frequency: "5 × weekly",
    location: "pull_out",
    description: "Specialized instruction in reading — small group (1:4 ratio), explicit phonics + comprehension routines.",
  },
  {
    serviceType: "special_education",
    minutes: 90,
    frequency: "5 × weekly",
    location: "pull_out",
    description: "Specialized instruction in mathematics — small group (1:4), evidence-based curriculum (Number Talks + Cognitively Guided Instruction).",
  },
  {
    serviceType: "special_education",
    minutes: 30,
    frequency: "5 × weekly",
    location: "push_in",
    description: "Co-taught support in ELA — SPED teacher in classroom alongside gen-ed teacher during reading instruction.",
  },
  {
    serviceType: "speech_language",
    minutes: 30,
    frequency: "2 × weekly",
    location: "pull_out",
    description: "Articulation therapy — individual, focus on /r/ and /l/ blends + carryover into conversation.",
  },
  {
    serviceType: "speech_language",
    minutes: 30,
    frequency: "1 × weekly",
    location: "pull_out",
    description: "Pragmatic language group (3:1) — perspective-taking, conversational turn-taking, repair strategies.",
  },
  {
    serviceType: "occupational_therapy",
    minutes: 30,
    frequency: "1 × weekly",
    location: "pull_out",
    description: "Direct OT — fine-motor, handwriting fluency, keyboard skills, sensory regulation strategies.",
  },
  {
    serviceType: "occupational_therapy",
    minutes: 15,
    frequency: "1 × monthly",
    location: "consult",
    description: "OT consult to classroom teacher on sensory strategies and seating arrangements.",
  },
  {
    serviceType: "physical_therapy",
    minutes: 30,
    frequency: "2 × monthly",
    location: "pull_out",
    description: "PT — gait training, balance, stair-navigation; community-based ambulation goals.",
  },
  {
    serviceType: "counseling",
    minutes: 30,
    frequency: "1 × weekly",
    location: "pull_out",
    description: "Individual counseling — coping-skill instruction, problem-solving, social-emotional check-in.",
  },
  {
    serviceType: "behavioral_support",
    minutes: 45,
    frequency: "1 × weekly",
    location: "push_in",
    description: "BCBA push-in observation + teacher coaching on BIP implementation; data review of ABC log.",
  },
];

// ── PWN TEMPLATES ──────────────────────────────────────────────────────

export interface PwnTemplate {
  triggerEvent:
    | "propose_initiate"
    | "propose_change"
    | "refuse_initiate"
    | "refuse_change";
  triggerScope: "identification" | "evaluation" | "placement" | "fape_provision";
  actionDescription: (name: string) => string;
  rationale: (name: string) => string;
  evaluationBasis: Array<{ kind: string; reference: string; reviewedAt?: string }>;
  proceduralSafeguardsStatement: string;
  parentAssistanceSources: string;
  optionsConsidered: Array<{ option: string; reasonRejected: string }>;
  otherRelevantFactors?: (name: string) => string;
}

export const PWN_PROPOSE_INITIAL_EVAL: PwnTemplate = {
  triggerEvent: "propose_initiate",
  triggerScope: "evaluation",
  actionDescription: (name) =>
    `The school proposes to conduct a Full Individual and Initial Evaluation (FIIE) for ${name} to determine whether ${name} qualifies for special-education services under the IDEA.`,
  rationale: (name) =>
    `Teacher and parent referral on Sep 9 documented persistent below-grade-level performance in reading and written expression despite Tier 2 RtI for 12 weeks. The campus child-find team reviewed ${name}'s progress on Sep 23 and recommended an initial evaluation.`,
  evaluationBasis: [
    { kind: "rti_record", reference: "Tier 2 reading intervention log Sep 5 – Nov 20" },
    { kind: "teacher_referral", reference: "Referral form submitted by Ms. Holloway (Sep 9)" },
    { kind: "parent_input", reference: "Parent concern form filed by family Sep 14" },
    { kind: "benchmark", reference: "DIBELS 8 ORF fall — 18th percentile" },
  ],
  proceduralSafeguardsStatement:
    "A copy of the procedural safeguards notice was attached to this letter and is also available on the campus website in English and Spanish. You may also request a paper copy from the front office or your child's case manager.",
  parentAssistanceSources:
    "Free legal-information services are available through Disability Rights Texas (1-800-252-9108) and Partners Resource Network's PEN Project (1-800-866-4726). Cedar Falls ISD's Parent Engagement Liaison, Ms. Velasquez, can also walk you through next steps (512-555-0142).",
  optionsConsidered: [
    {
      option: "Continue Tier 3 intervention without evaluation",
      reasonRejected:
        "After 12 weeks of Tier 2 + 6 weeks of Tier 3, the student remained ≥1.5 grade levels below peers. Continued intervention without evaluation risked further delay.",
    },
    {
      option: "Section 504 evaluation only",
      reasonRejected:
        "The pattern of academic delay and parent-reported processing concerns warrants the broader cognitive + academic evaluation an initial FIIE provides.",
    },
  ],
  otherRelevantFactors: (name) =>
    `${name} has been on Tier 2 since Sep 5 and Tier 3 since Oct 14. No prior evaluations on file.`,
};

export const PWN_PROPOSE_INITIAL_SERVICES: PwnTemplate = {
  triggerEvent: "propose_initiate",
  triggerScope: "fape_provision",
  actionDescription: (name) =>
    `Based on the Initial FIIE report dated and the eligibility determination made at the ARD on , the school proposes to begin special-education services for ${name} as described in the attached IEP.`,
  rationale: (name) =>
    `${name} was found to meet IDEA eligibility under "Specific Learning Disability — Basic Reading." The proposed services target the deficit areas identified in the evaluation report: phonological decoding, reading fluency, and reading comprehension.`,
  evaluationBasis: [
    { kind: "evaluation_report", reference: "FIIE report finalized Apr 14, 2025" },
    { kind: "ard_minutes", reference: "Initial ARD minutes — eligibility determined" },
  ],
  proceduralSafeguardsStatement:
    "A copy of the procedural safeguards notice was attached to this letter and is also available on the campus website in English and Spanish.",
  parentAssistanceSources:
    "Disability Rights Texas (1-800-252-9108), Partners Resource Network (1-800-866-4726), and the Cedar Falls ISD Parent Engagement Liaison (Ms. Velasquez, 512-555-0142) are available to help you understand this proposal.",
  optionsConsidered: [
    {
      option: "Section 504 plan only",
      reasonRejected:
        "The IDEA eligibility determination requires specialized instruction beyond what a §504 plan provides.",
    },
    {
      option: "Inclusion-only services with no pull-out",
      reasonRejected:
        "Initial intensity of intervention (5×/week for 90 min) is needed to close the documented gap; pull-out small-group is the least-restrictive setting that delivers that intensity.",
    },
  ],
  otherRelevantFactors: (name) =>
    `Initial services proposed effective Monday of the next instructional week. Family contact: case manager will reach out within 48 hours of consent to schedule ${name}'s service start.`,
};

export const PWN_REFUSE_PARENT_REQUESTED_SERVICE: PwnTemplate = {
  triggerEvent: "refuse_initiate",
  triggerScope: "fape_provision",
  actionDescription: (name) =>
    `The school will not initiate the privately-arranged dyslexia tutoring program (parent-requested) as a related service under ${name}'s IEP.`,
  rationale: (name) =>
    `The team reviewed the parent's request at the ARD on Nov 12. ${name}'s current IEP includes 90 min/day of specialized reading instruction using an evidence-based program (SPIRE), which the team finds appropriate to confer educational benefit. Adding an additional outside-vendor service is not necessary for FAPE.`,
  evaluationBasis: [
    { kind: "iep_progress", reference: "Q1 progress report on reading goals" },
    { kind: "ard_minutes", reference: "Nov 12 ARD discussion notes" },
  ],
  proceduralSafeguardsStatement:
    "A copy of the procedural safeguards notice was attached. You have the right to disagree with this decision and may request a facilitated IEP meeting, mediation, or a due process hearing.",
  parentAssistanceSources:
    "Disability Rights Texas (1-800-252-9108) can help you understand dispute-resolution options.",
  optionsConsidered: [
    {
      option: "Add the parent-requested vendor service to the IEP",
      reasonRejected:
        "The student is making documented progress on the current reading services; FAPE does not require maximizing potential.",
    },
    {
      option: "Increase current SPIRE block by 30 min/day",
      reasonRejected: "Current minutes are appropriate per recent progress data; will revisit at the annual ARD.",
    },
  ],
  otherRelevantFactors: (name) =>
    `${name}'s case manager will revisit reading-service intensity at the next progress-report window if mastery slips below the team-agreed threshold.`,
};

export const PWN_PROPOSE_PLACEMENT_CHANGE: PwnTemplate = {
  triggerEvent: "propose_change",
  triggerScope: "placement",
  actionDescription: (name) =>
    `The school proposes to change ${name}'s placement from the general-education classroom with co-teaching support to a self-contained learning lab for English Language Arts and Mathematics, beginning the second nine-weeks.`,
  rationale: (name) =>
    `${name}'s Q1 progress shows < 25% mastery on the IEP reading and math goals despite full implementation of the current service plan. The team believes a smaller-group setting with explicit instruction is needed to make progress in the least-restrictive environment.`,
  evaluationBasis: [
    { kind: "iep_progress", reference: "Q1 progress report — reading + math goals" },
    { kind: "classroom_observation", reference: "3 observations by case manager (Oct 4 / Oct 18 / Nov 1)" },
    { kind: "ard_minutes", reference: "Nov 8 ARD discussion notes" },
  ],
  proceduralSafeguardsStatement:
    "A copy of the procedural safeguards notice was attached. Placement changes are significant; please review carefully and reach out with questions before the proposed effective date.",
  parentAssistanceSources:
    "Cedar Falls ISD Parent Engagement Liaison Ms. Velasquez (512-555-0142) and the campus principal Mr. Aguilar (512-555-0140) are both available to walk through this change.",
  optionsConsidered: [
    {
      option: "Keep current co-taught placement, add 30 min/day pull-out",
      reasonRejected:
        "Schedule analysis showed no available pull-out block during the academic day without removing the student from electives, which would isolate the student further.",
    },
    {
      option: "Increase co-teaching frequency from 3×/wk to 5×/wk",
      reasonRejected:
        "The co-teaching model has shown < 25% mastery progress; the team believes the issue is instructional intensity, not coverage frequency.",
    },
  ],
  otherRelevantFactors: (name) =>
    `${name} will continue to attend electives and lunch in the general-education setting; the change is scoped to ELA and Mathematics blocks only. Family transportation arrangements remain unchanged.`,
};

export const PWN_TEMPLATES: PwnTemplate[] = [
  PWN_PROPOSE_INITIAL_EVAL,
  PWN_PROPOSE_INITIAL_SERVICES,
  PWN_REFUSE_PARENT_REQUESTED_SERVICE,
  PWN_PROPOSE_PLACEMENT_CHANGE,
];

// ── PARENT MESSAGE / CASE-MANAGER NOTE TEMPLATES ───────────────────────

export interface MessageTemplate {
  subject: string;
  topic: string;
  sender: "case_manager" | "parent" | "teacher";
  body: (name: string) => string;
}

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    subject: "Quick update on this week",
    topic: "progress_report",
    sender: "case_manager",
    body: (name) =>
      `Hi — wanted to share that ${name} had a strong week on the reading goal. Three probes at or above 95 WCPM with prosody score of 3. Goal is 110 by the annual; we're on track. Let me know if you want to chat. — Ms. Alvarez`,
  },
  {
    subject: "Question about the Tuesday session",
    topic: "scheduling",
    sender: "parent",
    body: (name) =>
      `Hi Ms. Alvarez, ${name} mentioned that Tuesday's speech session was canceled? Is that a one-time thing or is the schedule changing? She likes the consistency. Thanks — Maria`,
  },
  {
    subject: "Re: Question about the Tuesday session",
    topic: "scheduling",
    sender: "case_manager",
    body: (name) =>
      `Hi Maria — yes, Ms. Chen had a campus conflict on Tuesday and made up the session yesterday afternoon. Schedule is back to normal next week. ${name} did well in the makeup — same /r/ accuracy as her best probe last month. — Ms. Alvarez`,
  },
  {
    subject: "ARD meeting reminder",
    topic: "ard",
    sender: "case_manager",
    body: (name) =>
      `Hi — sending a friendly reminder that ${name}'s annual ARD is scheduled for next Thursday at 3:30pm. Spanish interpretation will be available. Let me know if the time still works or if we need to reschedule. — Mr. Brooks`,
  },
  {
    subject: "Worried about homework",
    topic: "implementation",
    sender: "parent",
    body: (name) =>
      `${name} has been crying at homework time this week. He says math is too hard. I'm wondering if the supports are being used in the classroom — he's bringing home worksheets that don't look chunked. Can we look at this?`,
  },
];

// ── 504 ACCOMMODATIONS ─────────────────────────────────────────────────

export const SECTION_504_ACCOMMODATIONS = [
  {
    description: "Extended time (1.5x) on classwork and assessments lasting more than 30 minutes.",
    setting: "all general-education and assessment settings",
    frequency: "as needed",
  },
  {
    description: "Preferential seating away from windows and high-traffic areas.",
    setting: "all classrooms",
    frequency: "continuous",
  },
  {
    description: "Permission to leave class without a pass for medication access or restroom.",
    setting: "all classrooms",
    frequency: "as needed",
  },
  {
    description: "Frequent movement breaks every 25 minutes of sustained seatwork.",
    setting: "all academic settings",
    frequency: "every 25 minutes",
  },
  {
    description: "Use of fidget tool during instruction.",
    setting: "all classrooms",
    frequency: "continuous",
  },
];
