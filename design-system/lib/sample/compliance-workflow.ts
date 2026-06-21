// Typed fixtures for the four compliance / planning surfaces:
//   /transition       — student-voice transition plan (interview + domains + course of study)
//   /section-504      — a lighter 504 accommodations plan
//   /manifestation    — a §300.530(e) two-prong manifestation determination
//   /admin/due-process — the district's open complaints / mediations / hearings, with clocks
//
// All names are fictional. CFR text lives only inside expand-to-read disclosures
// on the surfaces; the fixtures carry it as `citation` strings, never as chrome.

// ─────────────────────────────────────────────────────────────────────────────
// /transition
// ─────────────────────────────────────────────────────────────────────────────

export type TransitionStudent = {
  shortName: string;
  fullName: string;
  preferredName: string;
  age: number;
  grade: string;
  setting: string;
  caseManagerShortName: string;
  meetingDate: string;
};

export type TransitionAnswer = {
  id: string;
  prompt: string;
  byStudent: string;
  followUp?: string;
};

export type TransitionDomainKey =
  | "employment"
  | "education"
  | "independent-living"
  | "community";

export type TransitionDomain = {
  key: TransitionDomainKey;
  label: string;
  blurb: string;
  goal: string;
  service: string;
  agency?: string;
};

export type CourseOfStudyYear = {
  grade: string;
  schoolYear: string;
  focus: string;
  current?: boolean;
};

export const transitionStudent: TransitionStudent = {
  shortName: "Maya O.",
  fullName: "Maya Osei",
  preferredName: "Maya",
  age: 15,
  grade: "Grade 9",
  setting: "Jefferson High · general education + resource room",
  caseManagerShortName: "Sam Davies",
  meetingDate: "Friday, May 23",
};

export const transitionAnswers: TransitionAnswer[] = [
  {
    id: "t-1",
    prompt: "What do you want to be doing five years from now?",
    byStudent:
      "Studying graphic design, or working at a print shop. I like making things you can hold.",
  },
  {
    id: "t-2",
    prompt: "What do you want to do right after high school?",
    byStudent: "Community college, two years. Then transfer if I like it.",
    followUp:
      "We'll add a college-visit goal and connect with the disability-services office at the local community college this summer.",
  },
  {
    id: "t-3",
    prompt: "Where do you want to live?",
    byStudent: "With my family for a while. Maybe a roommate later.",
  },
  {
    id: "t-4",
    prompt: "What helps you do your best work?",
    byStudent:
      "Knowing exactly what's due and when. A quiet room to start. Headphones.",
  },
  {
    id: "t-5",
    prompt: "What gets in your way?",
    byStudent: "Long instructions when I'm tired. Lots of people talking at once.",
  },
];

export const transitionDomains: TransitionDomain[] = [
  {
    key: "employment",
    label: "Employment",
    blurb: "What Maya wants to do for a living, and how we get her there.",
    goal: "By the end of Grade 11, Maya will complete a 60-hour summer internship in a print or graphic-design setting.",
    service: "Career-exploration block + work-experience program (junior year)",
    agency: "Maple Workforce — youth-employment liaison",
  },
  {
    key: "education",
    label: "Education & training",
    blurb: "What kind of training or schooling comes after high school.",
    goal: "By the end of Grade 12, Maya will tour two community colleges and complete one application with accommodations documented.",
    service: "College & career counseling · monthly check-ins",
    agency: "Local community-college disability-services office",
  },
  {
    key: "independent-living",
    label: "Independent living",
    blurb: "Money, transit, cooking, scheduling — life on her own.",
    goal: "By the end of Grade 11, Maya will ride the city bus to and from a chosen destination independently three times.",
    service: "Independent-living block · once a week",
  },
  {
    key: "community",
    label: "Community participation",
    blurb: "Connection and recreation beyond the school day.",
    goal: "By the end of Grade 10, Maya will join one art-related community group and attend at least four sessions.",
    service: "Family + counselor support to identify groups",
    agency: "City Recreation — Saturday studios",
  },
];

export const transitionCourseOfStudy: CourseOfStudyYear[] = [
  {
    grade: "Grade 9",
    schoolYear: "2025–26",
    focus: "Foundations · keyboarding · introduction to design",
    current: true,
  },
  {
    grade: "Grade 10",
    schoolYear: "2026–27",
    focus: "Design I + Algebra · career-exploration block",
  },
  {
    grade: "Grade 11",
    schoolYear: "2027–28",
    focus: "Design II + work-experience program (summer internship)",
  },
  {
    grade: "Grade 12",
    schoolYear: "2028–29",
    focus: "Senior portfolio · college applications + transition fair",
  },
];

export const transitionCitation = {
  ref: "34 CFR § 300.320(b) — Transition services",
  text: "Beginning not later than the first IEP to be in effect when the child turns 16, or younger if determined appropriate by the IEP Team, and updated annually thereafter, the IEP must include — (1) appropriate measurable postsecondary goals based upon age-appropriate transition assessments related to training, education, employment, and, where appropriate, independent living skills; and (2) the transition services (including courses of study) needed to assist the child in reaching those goals.",
};

// ─────────────────────────────────────────────────────────────────────────────
// /section-504
// ─────────────────────────────────────────────────────────────────────────────

export type Section504Accommodation = {
  id: string;
  label: string;
  where: string;
  detail: string;
};

export type Section504Plan = {
  shortName: string;
  fullName: string;
  preferredName: string;
  grade: string;
  caseNumber: string;
  building: string;
  effectiveFrom: string;
  reviewOn: string;
  status: "active" | "draft" | "in-review";
  primaryConcern: string;
  majorLifeActivities: string[];
  accommodations: Section504Accommodation[];
  reviewNotes: string;
};

export const section504Plan: Section504Plan = {
  shortName: "Rae L.",
  fullName: "Rae Lin",
  preferredName: "Rae",
  grade: "Grade 4",
  caseNumber: "CM-26-0207",
  building: "Lincoln Elementary",
  effectiveFrom: "Mar 14, 2026",
  reviewOn: "Mar 14, 2027",
  status: "active",
  primaryConcern:
    "Anxiety that affects test performance and class participation. Rae knows the material; the plan is about removing the conditions that get in the way of showing it.",
  majorLifeActivities: ["Concentrating", "Learning", "Test-taking"],
  accommodations: [
    {
      id: "a-1",
      label: "Extended time on assessments",
      where: "All classroom and standardized assessments",
      detail:
        "Time-and-a-half on tests longer than 20 minutes. Stop-the-clock breaks available on student request.",
    },
    {
      id: "a-2",
      label: "Quiet testing environment",
      where: "All summative assessments",
      detail:
        "Move to library or counselor's office. Up to four students; no group passes through during the test.",
    },
    {
      id: "a-3",
      label: "Check-in before high-stakes moments",
      where: "Counselor's office",
      detail:
        "Five-minute pre-test check-in available. Rae initiates by handing the desk card to the teacher.",
    },
    {
      id: "a-4",
      label: "Alternative to oral presentations",
      where: "Whole-class participation",
      detail:
        "Option to record and submit, or to present to the teacher one-on-one for the same credit.",
    },
  ],
  reviewNotes:
    "Plan revisited annually. Family or any teacher may request an interim review at any time. If accommodations stop being effective or new needs emerge, the team will consider whether a special-education referral is appropriate.",
};

export const section504Citation = {
  ref: "Section 504 of the Rehabilitation Act of 1973 — 29 U.S.C. § 794 (implementing regulations at 34 CFR Part 104)",
  text: "A Section 504 plan provides accommodations for a student with a physical or mental impairment that substantially limits a major life activity. Unlike an IEP, it does not include specially designed instruction or measurable annual goals. If the team determines that specialized instruction is needed, the appropriate path is a referral for an IEP under IDEA.",
};

// ─────────────────────────────────────────────────────────────────────────────
// /manifestation — §300.530(e) two-prong determination
// ─────────────────────────────────────────────────────────────────────────────

export type ManifestationDisciplineFlag = {
  id: "over-ten-days" | "pattern" | "special-circumstance";
  label: string;
  detail: string;
  active: boolean;
};

export type ManifestationProng = {
  id: "conduct-caused-by" | "failure-to-implement";
  ordinal: 1 | 2;
  question: string;
  framing: string;
  // The evidence the team should weigh before answering — surfaced inline.
  evidence: string[];
};

export type ManifestationCase = {
  studentShortName: string;
  studentFullName: string;
  preferredName: string;
  grade: string;
  building: string;
  caseNumber: string;
  // Plain-language description of the conduct under review.
  incidentSummary: string;
  incidentDate: string;
  removalDays: number;
  meetingBy: string; // statutory: within 10 school days of the decision to change placement
  meetingDaysRemaining: number;
  disciplineFlags: ManifestationDisciplineFlag[];
  prongs: ManifestationProng[];
};

export const manifestationCase: ManifestationCase = {
  studentShortName: "Daniel R.",
  studentFullName: "Daniel Reyes",
  preferredName: "Daniel",
  grade: "Grade 7",
  building: "Madison Middle",
  caseNumber: "CM-26-0188",
  incidentSummary:
    "Daniel left class without permission and, when a staff member followed, pushed past them in the hallway. No injury. The proposed removal would take his total out-of-school days past ten for the year.",
  incidentDate: "May 19, 2026",
  removalDays: 4,
  meetingBy: "Fri, May 29",
  meetingDaysRemaining: 1,
  disciplineFlags: [
    {
      id: "over-ten-days",
      label: "More than 10 cumulative days",
      detail:
        "This removal would put Daniel past 10 school days of removal this year — a change of placement that triggers this review.",
      active: true,
    },
    {
      id: "pattern",
      label: "Pattern of removals",
      detail:
        "Three prior short removals this year, all for leaving class. The team should weigh whether they form a pattern.",
      active: true,
    },
    {
      id: "special-circumstance",
      label: "Weapon · drugs · serious bodily injury",
      detail:
        "None of the special circumstances under §300.530(g) apply. No weapon, controlled substance, or serious bodily injury.",
      active: false,
    },
  ],
  prongs: [
    {
      id: "conduct-caused-by",
      ordinal: 1,
      question:
        "Was the conduct caused by, or did it have a direct and substantial relationship to, Daniel's disability?",
      framing:
        "Weigh what the team knows about how the disability shows up day to day against what happened in this specific incident.",
      evidence: [
        "Eligibility category: Emotional disability, with documented difficulty regulating frustration.",
        "FBA notes that leaving the room is Daniel's most frequent escape behavior under academic stress.",
        "The class was a timed writing task — a known trigger named in the BIP.",
      ],
    },
    {
      id: "failure-to-implement",
      ordinal: 2,
      question:
        "Was the conduct the direct result of the school's failure to implement the IEP?",
      framing:
        "Check whether the supports promised in the IEP and BIP were actually in place at the moment of the incident.",
      evidence: [
        "The BIP calls for a scheduled break pass during timed tasks; the substitute teacher was not briefed on it.",
        "The break-pass log shows no offered break on the day of the incident.",
        "Case manager confirms the de-escalation protocol was not started before the removal.",
      ],
    },
  ],
};

export const manifestationCitation = {
  ref: "34 CFR § 300.530(e) — Manifestation determination",
  text: "Within 10 school days of any decision to change the placement of a child with a disability because of a violation of a code of student conduct, the LEA, the parent, and relevant members of the IEP Team must review all relevant information in the student's file to determine — (i) if the conduct in question was caused by, or had a direct and substantial relationship to, the child's disability; or (ii) if the conduct in question was the direct result of the LEA's failure to implement the IEP. If either is answered yes, the conduct must be determined to be a manifestation of the child's disability.",
};

// ─────────────────────────────────────────────────────────────────────────────
// /admin/due-process
// ─────────────────────────────────────────────────────────────────────────────

export type DueProcessKind = "complaint" | "mediation" | "hearing";

export type DueProcessStatus =
  | "intake"
  | "resolution-period"
  | "in-mediation"
  | "hearing-scheduled";

export type DueProcessItem = {
  id: string;
  kind: DueProcessKind;
  studentShortName: string;
  caseNumber: string;
  building: string;
  openedOn: string;
  daysOpen: number;
  daysAllowed: number; // statutory clock
  status: DueProcessStatus;
  nextStep: string;
  representedBy?: string;
  internalLead: string;
};

export const dueProcess: DueProcessItem[] = [
  {
    id: "dp-4",
    kind: "complaint",
    studentShortName: "Mei P.",
    caseNumber: "CM-26-0142",
    building: "Roosevelt K-8",
    openedOn: "2026-05-10",
    daysOpen: 4,
    daysAllowed: 60,
    status: "intake",
    nextStep: "Acknowledge in writing — due Fri, May 16",
    internalLead: "Aisha R.",
  },
  {
    id: "dp-2",
    kind: "mediation",
    studentShortName: "Priya R.",
    caseNumber: "CM-26-0301",
    building: "Madison Middle",
    openedOn: "2026-05-02",
    daysOpen: 12,
    daysAllowed: 30,
    status: "in-mediation",
    nextStep: "Second mediation session — Thu, May 22",
    internalLead: "S. Choi",
  },
  {
    id: "dp-1",
    kind: "complaint",
    studentShortName: "Theo B.",
    caseNumber: "CM-26-0079",
    building: "Lincoln Elementary",
    openedOn: "2026-04-22",
    daysOpen: 22,
    daysAllowed: 60,
    status: "resolution-period",
    nextStep: "Resolution meeting — Mon, May 19",
    representedBy: "Family advocate · Maple Parent Center",
    internalLead: "Dr. Park",
  },
  {
    id: "dp-3",
    kind: "hearing",
    studentShortName: "Olu K.",
    caseNumber: "CM-26-0204",
    building: "Jefferson High",
    openedOn: "2026-03-08",
    daysOpen: 67,
    daysAllowed: 75,
    status: "hearing-scheduled",
    nextStep: "Hearing Tue, Jun 03 — district counsel briefed",
    representedBy: "Attorney · Henson & Lee",
    internalLead: "District counsel",
  },
];

export const dueProcessSummary = {
  open: dueProcess.length,
  approachingDeadline: dueProcess.filter(
    (d) => d.daysAllowed - d.daysOpen < 14,
  ).length,
  ytdClosed: 7,
  medianDaysToResolution: 41,
};

export const dueProcessCitations: { ref: string; text: string }[] = [
  {
    ref: "34 CFR § 300.151",
    text: "State complaint procedures: a 60-day resolution window runs from receipt of the complaint, with limited extensions for exceptional circumstances.",
  },
  {
    ref: "34 CFR § 300.510",
    text: "Resolution process for a due-process complaint: a 30-day resolution period runs before a hearing may proceed.",
  },
  {
    ref: "34 CFR § 300.515",
    text: "Hearing decisions: a final decision is due not later than 45 days after the resolution period ends, subject to permissible extensions granted by the hearing officer.",
  },
];

// Urgency helper — shared by the due-process surface and any clock UI. Returns
// the DeadlinePill tone for a given count of days remaining. Tone is derived
// here, never invented at the call site, so every clock reads the same way.
export function clockTone(daysRemaining: number): "neutral" | "warning" | "alarm" {
  if (daysRemaining < 7) return "alarm";
  if (daysRemaining < 14) return "warning";
  return "neutral";
}
