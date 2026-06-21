/**
 * Primary-source citation manifest.
 *
 * Every load-bearing obligation in the prototype is anchored to a verbatim
 * primary-source quote (federal regulation, Texas statute, Texas admin code,
 * or controlling SCOTUS precedent). This manifest exposes those anchors so
 * the UI can render `<CitationPopover oblId="OBL-019" />` and have the
 * operative text appear inline.
 *
 * Quotes are verbatim from the analytical notes in
 * docs/case-management-research/sources/. If a quote here drifts from the
 * analytical note, fix it here — the note is the source of truth.
 *
 * Shape per obligation:
 *   - `federal`: the federal floor (always present; may be silent)
 *   - `state`: the Texas operationalization (where Texas adds or differs)
 *   - `precedent`: optional controlling court precedent
 *
 * For obligations where federal is silent and Texas controls, `federal.text`
 * is the empty string but the `pinpoint` still names the relevant section so
 * the user sees "federal is silent on this point."
 */

export interface CitationLayer {
  pinpoint: string;
  text: string;
  sourceUrl?: string;
  sourceLabel?: string;
}

export interface CitationEntry {
  oblId: string;
  title: string;
  /** Short one-line summary of what the obligation requires. */
  summary: string;
  federal?: CitationLayer;
  state?: CitationLayer;
  precedent?: CitationLayer;
  /** Where the prototype enforces this. */
  enforcement?: string;
}

export const CITATIONS: Record<string, CitationEntry> = {
  "OBL-001": {
    oblId: "OBL-001",
    title: "Initial FIE within 45 school days of parental consent",
    summary:
      "Texas substitutes a 45-school-day evaluation timeline for the federal 60-calendar-day floor; absences ≥ 3 extend the deadline by the full absence count.",
    federal: {
      pinpoint: "34 CFR §300.301(c)(1)",
      text: "The evaluation must be conducted within 60 days of receiving parental consent for the evaluation; or if the State establishes a timeframe within which the evaluation must be conducted, within that timeframe.",
      sourceUrl: "https://sites.ed.gov/idea/regs/b/d/300.301",
      sourceLabel: "34 CFR Part 300, Subpart D",
    },
    state: {
      pinpoint: "19 TAC §89.1011(d)(1)",
      text: "Not later than the 45th school day following the date on which the school district receives written consent for the evaluation from the student's parent, except that if a student has been absent from school during that period on three or more school days, that period must be extended by a number of school days equal to the number of school days during that period on which the student has been absent.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
      sourceLabel: "19 TAC §89.1011 (Texas Commissioner's Rules)",
    },
    enforcement: "src/lib/deadlines/timelines.ts TIMELINE_OBL_001_FIIE",
  },
  "OBL-002": {
    oblId: "OBL-002",
    title: "Post-FIE ARD committee meeting within 30 calendar days",
    summary:
      "ARD committee must determine initial eligibility and develop IEP/placement within 30 calendar days of FIE report completion. Two summer carve-outs.",
    federal: {
      pinpoint: "34 CFR §300.323(c)",
      text: "Each public agency must ensure that an IEP is in effect before special education and related services are provided to an eligible child under this part.",
      sourceUrl: "https://sites.ed.gov/idea/regs/b/d/300.323",
    },
    state: {
      pinpoint: "19 TAC §89.1011(g)",
      text: "The admission, review, and dismissal (ARD) committee must make its decisions regarding a student's initial eligibility determination and, if appropriate, individualized education program (IEP) and placement within 30 calendar days from the date of the completion of the written FIIE report.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
      sourceLabel: "19 TAC §89.1011 (Texas Commissioner's Rules)",
    },
    enforcement: "src/lib/deadlines/timelines.ts TIMELINE_OBL_002_POST_FIE_ARD",
  },
  "OBL-004": {
    oblId: "OBL-004",
    title: "Annual ARD at least every 365 days",
    summary:
      "IEP must be reviewed periodically, but at least annually, to determine progress and revise as appropriate.",
    federal: {
      pinpoint: "34 CFR §300.324(b)(1)",
      text: "Each public agency must ensure that the IEP Team reviews the child's IEP periodically, but not less than annually, to determine whether the annual goals for the child are being achieved.",
      sourceUrl: "https://sites.ed.gov/idea/regs/b/d/300.324",
    },
    state: {
      pinpoint: "19 TAC §89.1055(o)",
      text: "A student's ARD committee shall review at least annually the issues described in subsections (k), (l), and (n) of this section and, if necessary, update the portions of the student's IEP that address those issues.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
    },
    enforcement: "src/lib/deadlines/timelines.ts TIMELINE_OBL_004_ANNUAL_ARD",
  },
  "OBL-005": {
    oblId: "OBL-005",
    title: "Triennial reevaluation every 3 years (waivable in writing)",
    summary:
      "Reevaluation at least once every 3 years unless parent and LEA agree in writing it is unnecessary. Federal anchor only; Texas does not add a state-specific timeline.",
    federal: {
      pinpoint: "34 CFR §300.303(b)(2)",
      text: "A reevaluation conducted under paragraph (a) of this section must occur at least once every 3 years, unless the parent and the public agency agree that a reevaluation is unnecessary.",
      sourceUrl: "https://sites.ed.gov/idea/regs/b/d/300.303",
    },
    enforcement: "src/lib/deadlines/timelines.ts TIMELINE_OBL_005_TRIENNIAL",
  },
  "OBL-007": {
    oblId: "OBL-007",
    title: "Five-school-day ARD written notice to parent",
    summary:
      "Written ARD notice at least 5 school days before the meeting (unless parent agrees to shorter timeframe).",
    federal: {
      pinpoint: "34 CFR §300.322(a)",
      text: "Each public agency must take steps to ensure that one or both of the parents of a child with a disability are present at each IEP Team meeting or are afforded the opportunity to participate, including — (1) Notifying parents of the meeting early enough to ensure that they will have an opportunity to attend.",
      sourceUrl: "https://sites.ed.gov/idea/regs/b/d/300.322",
    },
    state: {
      pinpoint: "19 TAC §89.1050(d)",
      text: "The school district must provide the parents with written notice of the ARD committee meeting that meets the requirements in 34 CFR, §300.322, at least five school days before the meeting unless the parents agree to a shorter timeframe.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
    },
    enforcement: "src/lib/deadlines/timelines.ts TIMELINE_OBL_007_ARD_NOTICE",
  },
  "OBL-014": {
    oblId: "OBL-014",
    title: "Prior Written Notice — 7 required content fields",
    summary:
      "PWN whenever LEA proposes or refuses to initiate or change identification, evaluation, placement, or FAPE. Must contain seven specific content elements.",
    federal: {
      pinpoint: "34 CFR §300.503(b)",
      text: "The notice required under paragraph (a) of this section must include — (1) A description of the action proposed or refused by the agency; (2) An explanation of why the agency proposes or refuses to take the action; (3) A description of each evaluation procedure, assessment, record, or report used as a basis for the proposed or refused action; (4) A statement that the parents of a child with a disability have protection under the procedural safeguards…; (5) Sources for parents to contact to obtain assistance in understanding the provisions of this part; (6) A description of other options that the IEP Team considered and the reasons why those options were rejected; and (7) A description of other factors that are relevant to the agency's proposal or refusal.",
      sourceUrl: "https://sites.ed.gov/idea/regs/b/e/300.503",
    },
    state: {
      pinpoint: "19 TAC §89.1075(h)",
      text: "Whenever a school district proposes or refuses to initiate or change the identification, evaluation, or educational placement of a student or the provision of a free appropriate public education to the student, the school district must provide prior written notice as required in 34 CFR, §300.503... This notice must be provided to the parent at least five school days before the school district proposes or refuses the action unless the parent agrees to a shorter timeframe.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
    },
    enforcement: "src/lib/pwn/index.ts validatePwn (7-field validator)",
  },
  "OBL-018": {
    oblId: "OBL-018",
    title: "Transfer-of-rights notice no later than one year before age of majority",
    summary:
      "Beginning at least one year before age 18, IEP must include a statement that student has been informed rights will transfer + information about guardianship alternatives including Texas Estates Code Ch. 1357 supported decision-making.",
    federal: {
      pinpoint: "34 CFR §300.320(c)",
      text: "Beginning not later than one year before the child reaches the age of majority under State law, the IEP must include a statement that the child has been informed of the child's rights under Part B of the Act, if any, that will transfer to the child on reaching the age of majority.",
      sourceUrl: "https://sites.ed.gov/idea/regs/b/d/300.320",
    },
    state: {
      pinpoint: "19 TAC §89.1049(a)",
      text: "Beginning at least one year before a student reaches 18 years of age, the student's individualized education program (IEP) must include a statement that the student has been informed that, unless the student's parent or other individual has been granted guardianship of the student under the Probate Code, Chapter XIII, Guardianship, all rights granted to the parent under the Individuals with Disabilities Education Act (IDEA), Part B, other than the right to receive any notice required under IDEA, Part B, will transfer to the student upon reaching age 18. The IEP must also state that the student has been provided information and resources regarding guardianship, alternatives to guardianship, including a supported decision-making agreement under Texas Estates Code, Chapter 1357.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
    },
    enforcement:
      "src/lib/legal-party/index.ts validateAdultStudentTransition",
  },
  "OBL-019": {
    oblId: "OBL-019",
    title: "10-school-day ARD recess on parent disagreement",
    summary:
      "When ARD members don't reach mutual agreement, parent must be offered a single opportunity to recess; reconvene within 10 school days. Carve-out: not required for campus-danger or expellable-offense students.",
    federal: {
      pinpoint: "(no federal analogue)",
      text: "Federal IDEA does not specify a recess procedure; Texas adds this requirement above the federal floor.",
    },
    state: {
      pinpoint: "19 TAC §89.1055(p)(1)",
      text: "When mutual agreement about all required elements of the IEP is not achieved, the parent who disagrees must be offered a single opportunity to recess and reconvene the ARD committee meeting. The period of time for reconvening the ARD committee meeting must not exceed ten school days, unless the parties mutually agree otherwise. The ARD committee must schedule the reconvened meeting at a mutually agreed upon time and place. The opportunity to recess and reconvene is not required when the student's presence on the campus presents a danger of physical harm to the student or others or when the student has committed an expellable offense.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
    },
    enforcement:
      "src/lib/machines/ard-lifecycle.ts TIMELINE_OBL_019_ARD_RECESS + recessAllowed guard",
  },
  "OBL-021": {
    oblId: "OBL-021",
    title: "Parent copy of IEP — Spanish required; other languages good-faith",
    summary:
      "If parent's native language is Spanish, the LEA MUST provide a written or audio Spanish translation of the IEP. Other languages get a good-faith effort.",
    federal: {
      pinpoint: "34 CFR §300.322(f)",
      text: "The public agency must give the parent a copy of the child's IEP at no cost to the parent.",
      sourceUrl: "https://sites.ed.gov/idea/regs/b/d/300.322",
    },
    state: {
      pinpoint: "19 TAC §89.1055(r)",
      text: "If the student's parent is unable to speak English and the parent's native language is Spanish, the school district must provide a written copy or audio recording of the student's IEP translated into Spanish. If the student's parent is unable to speak English and the parent's native language is a language other than Spanish, the school district must make a good faith effort to provide a written copy or audio recording of the student's IEP translated into the parent's native language.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
    },
    enforcement: "src/lib/pwn/index.ts spanishMandatoryRouting",
  },
  "OBL-025": {
    oblId: "OBL-025",
    title: "Autism supplement — 11 strategies must be considered",
    summary:
      "For autism-eligible students, the ARD committee must consider 11 specific peer-reviewed strategies at least annually.",
    state: {
      pinpoint: "19 TAC §89.1055(g)",
      text: "For students with autism eligible under §89.1040(c)(1)..., the strategies described in this subsection must be considered, at least annually based on peer-reviewed, research-based educational programming practices to the extent practicable and, when needed, addressed in the IEP: (1) extended educational programming; (2) daily schedules reflecting minimal unstructured time...; (3) in-home and community-based training...; (4) positive behavior support strategies; (5) futures planning for integrated learning...; (6) parent/family training and support; (7) suitable staff-to-student ratio; (8) communication interventions...; (9) social skills supports and strategies; (10) professional educator/staff support; (11) teaching strategies based on peer-reviewed, research-based practices.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
    },
    enforcement:
      "src/lib/machines/ard-lifecycle.ts REQUIRED_SPECIAL_FACTORS",
  },
  "OBL-037": {
    oblId: "OBL-037",
    title: "ARD record — name, position, signature + agree/disagree per member",
    summary:
      "The written IEP statement must include date, each member's name/position/signature, and whether the parent/adult student/administrator agreed or disagreed with the ARD decisions.",
    state: {
      pinpoint: "19 TAC §89.1055(q)",
      text: "The written statement of the IEP must document the decisions of the ARD committee with respect to issues discussed at each ARD committee meeting. The written statement must also include: (1) the date of the meeting; (2) the name, position, and signature of each member participating in the meeting; and (3) an indication of whether the child's parents, the adult student, if applicable, and the administrator agreed or disagreed with the decisions of the ARD committee.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
    },
    enforcement: "src/lib/machines/ard-lifecycle.ts recordingGate",
  },
  "OBL-057": {
    oblId: "OBL-057",
    title: "10-school-day cumulative removal threshold",
    summary:
      "Removals exceeding 10 cumulative school days in a school year constitute a change of placement; a manifestation determination is then required.",
    federal: {
      pinpoint: "34 CFR §300.530(b)–(c)",
      text: "School personnel under this section may remove a child with a disability who violates a code of student conduct from his or her current placement to an appropriate interim alternative educational setting, another setting, or suspension, for not more than 10 consecutive school days (to the extent those alternatives are applied to children without disabilities), and for additional removals of not more than 10 consecutive school days in that same school year for separate incidents of misconduct (as long as those removals do not constitute a change of placement under §300.536).",
      sourceUrl: "https://sites.ed.gov/idea/regs/b/e/300.530",
    },
    precedent: {
      pinpoint: "Honig v. Doe, 484 U.S. 305 (1988)",
      text: "The Court deferred to Department of Education guidance permitting temporary suspensions up to 10 school-days without constituting a prohibited 'change in placement.' Suspensions exceeding 10 days violate the stay-put provision.",
      sourceUrl: "https://www.law.cornell.edu/supremecourt/text/484/305",
      sourceLabel: "Honig v. Doe (SCOTUS, 1988)",
    },
    enforcement:
      "src/lib/machines/discipline.ts CUMULATIVE_THRESHOLD = 10",
  },
  "OBL-058": {
    oblId: "OBL-058",
    title: "Manifestation determination within 10 school days of placement change",
    summary:
      "When LEA decides a placement change for disciplinary reasons, an ARD committee must determine within 10 school days whether the behavior was a manifestation of the student's disability.",
    federal: {
      pinpoint: "34 CFR §300.530(e)",
      text: "Within 10 school days of any decision to change the placement of a child with a disability because of a violation of a code of student conduct, the LEA, the parent, and relevant members of the child's IEP Team... must review all relevant information in the student's file... to determine — (i) If the conduct in question was caused by, or had a direct and substantial relationship to, the child's disability; or (ii) If the conduct in question was the direct result of the LEA's failure to implement the IEP.",
      sourceUrl: "https://sites.ed.gov/idea/regs/b/e/300.530",
    },
    enforcement:
      "src/lib/machines/discipline.ts manifestation_determination state",
  },
  "OBL-061": {
    oblId: "OBL-061",
    title: "Restraint event — verbal-same-day + written-within-one-school-day notice",
    summary:
      "Restraint events require TWO parent notifications: (1) verbal good-faith effort on the day of restraint; (2) written notification within one school day. Plus 11 specific documentation items.",
    state: {
      pinpoint: "19 TAC §89.1053(e)(2)–(3)",
      text: "(e)(2) On the day restraint is utilized, a good faith effort must be made to verbally notify the parent(s) regarding the use of restraint. (e)(3) Written notification of the use of restraint must be placed in the mail or otherwise provided to the parent within one school day of the use of restraint.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
    },
    enforcement: "src/lib/machines/discipline.ts restraintEvents schema",
  },
  "OBL-068": {
    oblId: "OBL-068",
    title: "Endrew F. — IEP must be reasonably calculated to enable appropriate progress",
    summary:
      "FAPE substantive standard: IEPs must be 'appropriately ambitious in light of the child's circumstances' — 'merely more than de minimis' is insufficient.",
    precedent: {
      pinpoint: "Endrew F. v. Douglas County School Dist., 580 U.S. 386 (2017)",
      text: "To meet its substantive obligation under the IDEA, a school must offer an IEP reasonably calculated to enable a child to make progress appropriate in light of the child's circumstances. ... If that is not a reasonable prospect for a child, his IEP need not aim for grade-level advancement. But his educational program must be appropriately ambitious in light of his circumstances, just as advancement from grade to grade is appropriately ambitious for most children in the regular classroom. The goals may differ, but every child should have the chance to meet challenging objectives.",
      sourceUrl: "https://www.law.cornell.edu/supremecourt/text/15-827",
      sourceLabel: "Endrew F. v. Douglas County (SCOTUS, 2017)",
    },
    federal: {
      pinpoint: "34 CFR §300.320(a)(2) (post-Endrew F. reading)",
      text: "The IEP must include — A statement of measurable annual goals, including academic and functional goals, designed to — (i) Meet the child's needs that result from the child's disability to enable the child to be involved in and make progress in the general education curriculum; and (ii) Meet each of the child's other educational needs that result from the child's disability.",
    },
    enforcement: "src/lib/machines/ard-lifecycle.ts (substantive review at recording)",
  },
  "OBL-070": {
    oblId: "OBL-070",
    title: "SPP/APR Indicator 13 — 8-component transition IEP at age 14+",
    summary:
      "By age 14, IEPs must include measurable postsecondary goals, transition services, and 8 specific components per OSEP Indicator 13 monitoring.",
    federal: {
      pinpoint: "34 CFR §300.320(b); OSEP SPP/APR Indicator 13",
      text: "Beginning not later than the first IEP to be in effect when the child turns 16, or younger if determined appropriate by the IEP Team, and updated annually, thereafter, the IEP must include — (1) Appropriate measurable postsecondary goals based upon age appropriate transition assessments...; and (2) The transition services (including courses of study) needed to assist the child in reaching those goals.",
      sourceUrl: "https://sites.ed.gov/idea/regs/b/d/300.320",
    },
    state: {
      pinpoint: "19 TAC §89.1055(k)–(l)",
      text: "Not later than the first IEP to be in effect when the student turns 14 years of age, the ARD committee must consider and, if appropriate, address [six categories of transition planning] in the IEP. ... Beginning not later than the first IEP to be in effect when the student turns 14 years of age, or younger if determined appropriate by the ARD committee, the IEP must include: (1) appropriate measurable postsecondary goals based upon age-appropriate transition assessments...; and (2) the transition services, including courses of study, needed to assist the student in reaching the postsecondary goals.",
      sourceUrl:
        "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coe-tac-currently-in-effect/ch089aa.pdf",
    },
    enforcement: "(planned: W4 Indicator 13 panel)",
  },
};

/** Lookup helper. Returns null if oblId is not in the manifest. */
export function getCitation(oblId: string): CitationEntry | null {
  return CITATIONS[oblId] ?? null;
}

/** Returns all OBL IDs that have an entry in the manifest. */
export function citedObligationIds(): string[] {
  return Object.keys(CITATIONS).sort();
}
