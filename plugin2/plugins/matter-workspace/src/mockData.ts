/**
 * Stub fixture for Tranche 2 — Jasmine Bailey from the actual IEP
 * packet at waypoint-challenge/iep.pdf. Grounded data so the
 * snapshots can be compared against the real artifacts.
 *
 * NOT the real Document/Party/Matter primitives. Those land in a
 * later tranche as proper @plugin/* packages with stores, schemas,
 * and audit. For now: enough shape to populate the Overview cards
 * with realistic content.
 *
 * Per plugin2/temp/document-inventory.md: documents span 4 classes
 * (legal / communications / curriculum / reference). The mock set
 * below includes representatives from classes A, B, and C so the
 * Active Documents card demonstrates the spread.
 */

import type { PersonaKind } from "@plugin/core";

export type PartyKind = PersonaKind;

export interface Party {
  readonly id: string;
  readonly displayName: string;
  readonly kind: PartyKind;
  readonly role: string;
  readonly initials: string;
}

export type DocumentType =
  
  | "pwn"
  | "procedural_safeguards"
  | "iep"
  | "consent_evaluation"
  | "consent_placement"
  | "consent_records_release"
  | "evaluation_report"
  | "eligibility_determination"
  | "mdr"
  | "fba_bip"
  | "transition_plan"
  | "progress_report"
  | "administrative_data"
  | "service_log_summary"
  | "reed"
  
  | "meeting_notice"
  | "meeting_notes"
  | "message"
  | "phone_log"
  
  | "lesson"
  | "modified_lesson"
  | "curriculum_unit"
  | "student_work_sample"
  | "assessment_result";

// DocumentState is intentionally an open string. Each document-type
// plugin owns its own state vocabulary (PWN's machine: drafted /
// sent / acknowledged / objected / voided; consent's machine:
// requested / granted / refused / revoked; etc.). The doc.state
// column persists the per-type machine state value directly. UI
// display mappings (icon, color, label) live in each plugin's
// document type contribution — not in a closed cross-type union.
export type DocumentState = string;

export type DocumentSource =
  | "district"
  | "state"
  | "federal"
  | "school"
  | "parent"
  | "publisher"
  | "ai_generated";

export interface DocumentSummary {
  readonly id: string;
  readonly matterId: string;
  readonly type: DocumentType;
  readonly title: string;
  readonly state: DocumentState;
  readonly source: DocumentSource;
  readonly authorPartyId: string;
  readonly recipientPartyIds: readonly string[];
  readonly updatedAt: string;
  readonly previewLine: string;

  readonly body?: Readonly<Record<string, unknown>>;
  // Signature requirements seeded with the document. Each entry
  // becomes a row in doc_signatures via createSignatureRequirement
  // during seedFromMockData. signedAt is optional so seeds can ship
  // pre-signed slots (e.g., an IEP where the CM has already signed
  // and the parent is the one waiting).
  readonly signatureRequirements?: readonly {
    readonly partyId: string;
    readonly role: string;
    readonly signedAt?: string;
    readonly posture?: "agree" | "agree_with_exceptions" | "disagree";
  }[];
}

export interface ImportantDate {
  readonly label: string;
  readonly date: string; 
  readonly tone: "info" | "warn" | "muted";
}

export interface ActivityItem {
  readonly recordId: string;
  readonly eventId: string;
  readonly pluginId: string;
  readonly outcome: "begin" | "success" | "fail";
  readonly at: string;
  readonly actorPartyId: string;
  readonly summary: string;
  readonly documentId?: string;
   
  readonly href?: string;
}

export interface MatterStatusPill {
  readonly label: string;
  readonly tone: "info" | "warn" | "accent" | "muted";
}

// Transfer-in metadata for §300.323(e). Set when a student arrives from
// another LEA carrying an existing IEP. The receiving LEA must provide
// comparable services for ≤30 days from `receivedAt`, then either adopt
// the prior IEP or convene the team. `stopgapEndsAt` is the deadline.
export interface MatterTransferIn {
  readonly priorDistrict: string;
  readonly priorIepDate: string;
  readonly receivedAt: string;
  readonly stopgapEndsAt: string;

  readonly priorIepDocId?: string;
}

export interface MatterIdentity {
  readonly id: string;
  readonly type: "student";
  readonly title: string;
  readonly grade: string;
  readonly school: string;
  readonly summary: string;
  readonly status: readonly MatterStatusPill[];
  readonly partyIds: readonly string[];
  readonly importantDates: readonly ImportantDate[];
  readonly documentIds: readonly string[];
  readonly transferIn?: MatterTransferIn;
  // ISO date of the most recent eligibility determination. Anchors the
  // §300.303(b)(2) triennial reevaluation clock. Persisted into the
  // matter's identifiers JSON so computeDeadlinesForMatter can read it.
  readonly lastEligibilityDeterminedAt?: string;
}

const PARTIES: Record<string, Party> = {
  "party-jasmine": {
    id: "party-jasmine",
    displayName: "Jasmine Bailey",
    kind: "student",
    role: "Student",
    initials: "JB",
  },
  "party-jennifer": {
    id: "party-jennifer",
    displayName: "Jennifer Bailey",
    kind: "family",
    role: "Mother",
    initials: "JB",
  },
  "party-marisol": {
    id: "party-marisol",
    displayName: "Marisol Gutierrez-Stone",
    kind: "case_manager",
    role: "Case Manager · SPED",
    initials: "MG",
  },
  "party-tasha": {
    id: "party-tasha",
    displayName: "Tasha Holloway",
    kind: "administrator",
    role: "Director of Special Education",
    initials: "TH",
  },
  "party-adriana": {
    id: "party-adriana",
    displayName: "Adriana Pellegrini",
    kind: "administrator",
    role: "School District Contact",
    initials: "AP",
  },
  "party-casey": {
    id: "party-casey",
    displayName: "Casey Liu",
    kind: "case_manager",
    role: "Case Manager (you)",
    initials: "CL",
  },

  

  "casey-liu": {
    id: "casey-liu",
    displayName: "Casey Liu",
    kind: "case_manager",
    role: "Case Manager",
    initials: "CL",
  },
  "pat-rivera": {
    id: "pat-rivera",
    displayName: "Pat Rivera",
    kind: "family",
    role: "Parent",
    initials: "PR",
  },
  "priya-chen": {
    id: "priya-chen",
    displayName: "Dr. Priya Chen",
    kind: "evaluator",
    role: "Evaluator · School Psych",
    initials: "PC",
  },
  "sam-davies": {
    id: "sam-davies",
    displayName: "Sam Davies",
    kind: "special_ed_teacher",
    role: "Special Education Teacher",
    initials: "SD",
  },
  "avery-singh": {
    id: "avery-singh",
    displayName: "Avery Singh",
    kind: "administrator",
    role: "Administrator",
    initials: "AS",
  },
};

export const DOCUMENTS: Record<string, DocumentSummary> = {

  
  
  "doc-pwn-draft": {
    id: "doc-pwn-draft",
    matterId: "demo-001",
    type: "pwn",
    title: "Notice of Proposed Action — service-minute reduction",
    state: "drafted",
    source: "district",
    authorPartyId: "party-marisol",
    recipientPartyIds: ["party-jennifer"],
    updatedAt: "2026-05-25",
    previewLine:
      "Proposes a reduction in pull-out Math service minutes (60→45 min/wk). Drafted for parent review.",
    body: {
      proposedAction:
        "Reduce specialized Math instruction from 60 minutes/week of pull-out small-group to 45 minutes/week, with the released 15 minutes redirected into in-class push-in support delivered by the SPED teacher during the regular Math block.",
      reasonForAction:
        "Progress monitoring data over the last two quarters shows Jasmine meeting or exceeding her Math computation goal and approaching the problem-solving goal. The team believes a higher proportion of grade-level peer modeling during core instruction will accelerate generalization while preserving direct specialized instruction.",
      evaluationSources:
        "Quarterly progress reports (Sep 2025, Dec 2025); curriculum-based measurement probes administered weekly by the SPED teacher; classroom observation notes from the general-education Math teacher (Mar 2026).",
      proceduralSafeguards:
        "Notice of Procedural Safeguards (state-issued, English) was sent with this notice. See doc-procedural-safeguards in this matter.",
      parentResources:
        "Maria Lopez, district Parent Liaison, available M–F 8–4 at (555) 010-7733; also the state Parent Training & Information Center (PTI).",
      alternativesConsidered:
        "(1) Maintain current 60 min/week pull-out — rejected because the team believes peer-modeled core instruction will accelerate generalization. (2) Move to fully consultative service — rejected because direct specialized instruction is still needed for novel problem-solving skills.",
      otherFactors:
        "The reduction lines up with Jasmine's expressed preference (recorded in the Annual Review meeting notes) to spend more of the Math block with her general-education peers.",
    },
  },
  "doc-pwn-1210": {
    id: "doc-pwn-1210",
    matterId: "demo-001",
    type: "pwn",
    title: "Notice of Proposed Action — 12/10/2025",
    state: "sent",
    source: "district",
    authorPartyId: "party-tasha",
    recipientPartyIds: ["party-jennifer"],
    updatedAt: "2025-12-10",
    previewLine:
      "Proposes IEP/Amendment + Placement. Document return due 01/09/2026.",
    body: {
      proposedAction:
        "Initiate the 2025–2026 Annual IEP (continuation of specialized academic instruction in ELA + Math, related services in speech-language and counseling) and confirm continued placement in the general-education classroom with pull-out and push-in supports.",
      reasonForAction:
        "Annual Review on 12/09/2025 determined Jasmine continues to be eligible under Specific Learning Disability and continues to require specialized instruction to make appropriate progress in the general curriculum.",
      evaluationSources:
        "Existing eligibility data reviewed at Annual Review; progress reports from the prior IEP cycle; teacher input from current general-education and SPED teachers.",
      proceduralSafeguards:
        "Notice of Procedural Safeguards (state-issued, English) was sent with this notice.",
      parentResources:
        "Maria Lopez, district Parent Liaison, available M–F 8–4 at (555) 010-7733.",
      alternativesConsidered:
        "(1) Increase pull-out specialized instruction — rejected as Jasmine is making progress in the current LRE. (2) Move to fully consultative — rejected because direct specialized instruction is still needed.",
      otherFactors:
        "Jasmine and her parent both expressed in the Annual Review that they value continuing the current placement and support level.",
    },
  },
  "doc-iep-2025": {
    id: "doc-iep-2025",
    matterId: "demo-001",
    type: "iep",
    title: "Annual IEP — 2025-26",
    state: "in_review",
    source: "district",
    authorPartyId: "party-marisol",
    recipientPartyIds: ["party-jennifer"],
    updatedAt: "2025-12-09",
    previewLine:
      "Annual Review IEP. Awaiting parent consent before services begin.",
    body: {
      concerns:
        "Jasmine and her mother shared they want more peer-modeled instruction during Math while preserving direct specialized instruction for novel problem-solving.",
      vision:
        "By the end of this IEP year Jasmine reads grade-level texts with scaffolding, writes structured paragraphs with sentence frames, and self-advocates for breaks during multi-step tasks.",
      plaafp:
        "Jasmine is a 5th-grade student with Specific Learning Disability. Reading: 3rd-grade level fluency, 4th-grade level comprehension with scaffolding. Math: meeting computation goal; approaching problem-solving goal with quarterly gains of ~12%. Written expression: grade-level vocabulary, below-grade syntax. Social/emotional: strong peer relationships; benefits from scheduled breaks during tasks > 20 min.",
      annualGoals: [
        {
          id: "goal-1",
          text: "Read grade-level expository text with scaffolding (chunked text, vocabulary preview); answer 4/5 comprehension questions at the literal + inferential levels across 3 consecutive trials.",
          baseline:
            "Currently reading grade 3.5 texts with 70% comprehension on inferential questions.",
          target:
            "Grade 5 texts with chunking + read-aloud option at 80%.",
          measurementCadence: "weekly CBM probes",
          standardAlignment: "CCSS.ELA-Literacy.RL.5.1",
        },
        {
          id: "goal-2",
          text: "Compose a multi-paragraph response to a writing prompt using a graphic organizer and sentence-starter scaffolds; 80% of paragraphs include a topic sentence, 2+ supporting details, and a closing sentence across 4/5 weekly trials.",
          baseline:
            "Writes single paragraphs with 1 supporting detail; struggles to organize without scaffolds.",
          target: "Multi-paragraph (3+) structured response.",
          measurementCadence: "weekly writing samples",
          standardAlignment: "CCSS.ELA-Literacy.W.5.4",
        },
        {
          id: "goal-3",
          text: "Self-monitor by requesting a sensory break or movement break during work sessions > 20 minutes, in 4/5 opportunities across 2 consecutive weeks.",
          baseline:
            "Currently requests break in 2/5 opportunities; often hesitates to advocate.",
          target: "4/5 opportunities, parent + teacher observation log.",
          measurementCadence: "daily teacher log",
        },
      ],
      services: [
        {
          id: "svc-1",
          type: "Specialized academic instruction — ELA",
          minutesPerWeek: 200,
          frequency: "5 × 40 min/week",
          location: "Resource room (pull-out)",
          providerRole: "Special education teacher",
          startDate: "2025-12-09",
          endDate: "2026-12-08",
        },
        {
          id: "svc-2",
          type: "Specialized academic instruction — Math",
          minutesPerWeek: 45,
          frequency: "3 × 15 min/week",
          location: "General-ed classroom (push-in)",
          providerRole: "Special education teacher",
          startDate: "2025-12-09",
          endDate: "2026-12-08",
        },
        {
          id: "svc-3",
          type: "Speech-language services",
          minutesPerWeek: 30,
          frequency: "1 × 30 min/week",
          location: "Speech therapy room",
          providerRole: "SLP",
          startDate: "2025-12-09",
          endDate: "2026-12-08",
        },
        {
          id: "svc-4",
          type: "Counseling services",
          minutesPerWeek: 30,
          frequency: "1 × 30 min/week",
          location: "Counselor's office",
          providerRole: "School counselor",
          startDate: "2025-12-09",
          endDate: "2026-12-08",
        },
      ],
      accommodations: [
        {
          id: "acc-a4",
          text: "Chunked text + read-aloud option for grade-level reading passages.",
          scope: "both",
          rationale: "Supports comprehension goal #1.",
        },
        {
          id: "acc-a7",
          text: "Graphic organizer + sentence-starter scaffolds for written responses.",
          scope: "both",
          rationale: "Supports written expression goal #2.",
        },
        {
          id: "acc-a11",
          text: "Preview / rehearsal time for novel verbal presentation tasks.",
          scope: "instructional",
        },
        {
          id: "acc-a12",
          text: "Oral response option for novel writing prompts when scaffolds insufficient.",
          scope: "state_assessments",
        },
        {
          id: "acc-break",
          text: "Scheduled sensory / movement breaks during work sessions > 20 minutes.",
          scope: "instructional",
        },
      ],
      placement: {
        setting:
          "General-education classroom with pull-out specialized instruction (resource room) for ELA and push-in support for Math.",
        lreNonparticipationPercentage: 20,
        lreExplanation:
          "Jasmine spends 80% of the school day with non-disabled peers. The 20% non-participation is the ELA pull-out window; the team agreed this delivery model best meets her specialized instruction needs while preserving peer interaction.",
      },
      serviceDates: {
        initiation: "2025-12-09",
        duration: "365 days (annual)",
      },
      progressMeasurement:
        "Quarterly progress reports aligned with the general-ed report-card cycle; weekly CBM probes for goals 1 and 2; daily teacher log for goal 3. Reports go home in the parent's preferred language.",
      effectiveFrom: "2025-12-09",
      effectiveTo: "2026-12-08",
      amendmentReason: "annual_review",
    },
  },
  "doc-consent-placement": {
    id: "doc-consent-placement",
    matterId: "demo-001",
    type: "consent_placement",
    title: "IEP & Placement Consent Form",
    state: "draft",
    source: "district",
    authorPartyId: "party-marisol",
    recipientPartyIds: ["party-jennifer"],
    updatedAt: "2025-12-10",
    previewLine:
      "Required signature from parent before IEP services begin (per PWN).",
  },
  "doc-admin-data": {
    id: "doc-admin-data",
    matterId: "demo-001",
    type: "administrative_data",
    title: "Administrative Data Sheet — 12/09/2025",
    state: "finalized",
    source: "district",
    authorPartyId: "party-marisol",
    recipientPartyIds: [],
    updatedAt: "2025-12-09",
    previewLine:
      "Student + parent + meeting + assigned-school info, finalized at Annual Review.",
  },
  "doc-procedural-safeguards": {
    id: "doc-procedural-safeguards",
    matterId: "demo-001",
    type: "procedural_safeguards",
    title: "Notice of Procedural Safeguards",
    state: "sent",
    source: "state",
    authorPartyId: "party-tasha",
    recipientPartyIds: ["party-jennifer"],
    updatedAt: "2025-12-09",
    previewLine:
      "State-issued parent rights notice. Sent with PWN per §300.504.",
  },
  "doc-meeting-notes-1209": {
    id: "doc-meeting-notes-1209",
    matterId: "demo-001",
    type: "meeting_notes",
    title: "Annual Review Meeting — Notes",
    state: "finalized",
    source: "district",
    authorPartyId: "party-marisol",
    recipientPartyIds: [],
    updatedAt: "2025-12-09",
    previewLine:
      "Team reviewed Jasmine's progress; developed enclosed IEP for continued support.",
  },
  "doc-modified-lesson-community": {
    id: "doc-modified-lesson-community",
    matterId: "demo-001",
    type: "modified_lesson",
    title: "Modified Lesson: 'What is community?' (CommonLit Unit 1.1)",
    state: "in_review",
    source: "ai_generated",
    authorPartyId: "party-marisol",
    recipientPartyIds: [],
    updatedAt: "2026-05-24",
    previewLine:
      "Differentiated from Toby Lowe lesson + Jasmine's IEP goals (ELA + note-taking).",
    body: {
      sourceLessonId: "doc-lesson-community-1.1",
      sourceIepId: "doc-iep-2025",
      modifications: [
        {
          area: "Anchor text",
          original:
            "Read the full 1,400-word essay 'What is community?' independently before discussion.",
          modified:
            "Read the same essay with the first paragraph of each section pre-summarized in 1 sentence; have Jasmine read sections 1 and 3 independently; teacher reads sections 2 and 4 aloud while Jasmine follows along.",
          citation:
            "IEP doc-iep-2025 → goal §3.1 (reading-comprehension grade-level text with scaffolding); accommodation A.4 (chunked text + read-aloud option).",
        },
        {
          area: "Note-taking template",
          original:
            "Open-ended Cornell-notes page provided; students summarize each section in their own words.",
          modified:
            "Pre-printed template with one prompt per section ('In one sentence, what makes this group a community?') and a word bank of 8 community-related vocabulary terms.",
          citation:
            "IEP doc-iep-2025 → goal §3.3 (written expression with sentence-starter scaffolds); accommodation A.7 (graphic organizer + word bank).",
        },
        {
          area: "Discussion participation",
          original:
            "Whole-class discussion; students raise hands and respond extemporaneously.",
          modified:
            "Small-group (3 students) discussion first using the same prompts from the note-taking template, then one prepared sentence shared with the full class. Jasmine pre-rehearses her share with the SPED teacher during the 5-minute warm-up.",
          citation:
            "IEP doc-iep-2025 → goal §4.2 (oral expression with planning time); accommodation A.11 (preview/rehearse novel verbal tasks).",
        },
        {
          area: "Exit ticket",
          original:
            "Written paragraph (4–6 sentences): 'How is your neighborhood a community?'",
          modified:
            "Choice of (a) written paragraph using the template + word bank, or (b) 60-second voice memo answering the same prompt, transcribed by the SPED teacher.",
          citation:
            "IEP doc-iep-2025 → accommodation A.7 (graphic organizer); accommodation A.12 (oral response option for novel writing prompts).",
        },
      ],
      accommodationReminders: [
        "Extended time on the exit ticket (1.5× per accommodation A.2).",
        "Preferred seating near the SPED teacher's check-in spot.",
        "Allow noise-reducing headphones during independent reading.",
      ],
    },
  },
  "doc-msg-1215": {
    id: "doc-msg-1215",
    matterId: "demo-001",
    type: "message",
    title: "Re: When does Jasmine start her new accommodations?",
    state: "finalized",
    source: "parent",
    authorPartyId: "party-jennifer",
    recipientPartyIds: ["party-marisol"],
    updatedAt: "2025-12-15",
    previewLine:
      "Parent asks when extended-time accommodation begins; awaiting response.",
  },

  // ── Active IEPs for the demo caseload. effectiveFrom/effectiveTo
  //    are the canonical inputs to computeDeadlinesForMatter's annual
  //    review derivation; the dashboard derives the row pill from
  //    effectiveTo (or effectiveFrom + the configured annual_review
  //    timeline if effectiveTo is absent).
  "doc-iep-jimin": {
    id: "doc-iep-jimin",
    matterId: "matter-jimin",
    type: "iep",
    title: "Annual IEP — 2025-26 (overdue review)",
    state: "finalized",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2025-05-24",
    previewLine:
      "Effective 2025-05-25 through 2026-05-24. Annual review LATE — convene the team.",
    body: {
      effectiveFrom: "2025-05-25",
      effectiveTo: "2026-05-24",
      amendmentReason: "annual_review",
    },
  },
  "doc-iep-diego": {
    id: "doc-iep-diego",
    matterId: "matter-diego",
    type: "iep",
    title: "Annual IEP — 2025-26 (review approaching)",
    state: "finalized",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2025-06-02",
    previewLine: "Effective 2025-06-02 through 2026-06-01. Review imminent.",
    body: {
      effectiveFrom: "2025-06-02",
      effectiveTo: "2026-06-01",
      amendmentReason: "annual_review",
    },
  },
  "doc-iep-yusuf": {
    id: "doc-iep-yusuf",
    matterId: "matter-yusuf",
    type: "iep",
    title: "Annual IEP — 2025-26",
    state: "finalized",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2025-06-18",
    previewLine: "Effective 2025-06-18 through 2026-06-18.",
    body: {
      effectiveFrom: "2025-06-18",
      effectiveTo: "2026-06-18",
      amendmentReason: "annual_review",
    },
  },
  "doc-iep-aaliyah": {
    id: "doc-iep-aaliyah",
    matterId: "matter-aaliyah",
    type: "iep",
    title: "Annual IEP — 2026-27 (incl. transition plan)",
    state: "finalized",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2026-02-16",
    previewLine:
      "Effective 2026-02-16 through 2027-02-15. Transition planning per §300.320(b).",
    // Demo §300.320 content for Aaliyah Johnson (tenth grade, SLD).
    // Fictional — all data points, services, and goals are illustrative
    // and not derived from any real student record. The shape mirrors
    // IepProfile so the renderer + composer see the same fields.
    body: {
      effectiveFrom: "2026-02-16",
      effectiveTo: "2027-02-15",
      amendmentReason: "annual_review",
      concerns:
        "Family wants Aaliyah on a path to a four-year college. They asked the team to add explicit support for college-prep reading load and standardized-test pacing. Aaliyah wants more independence in choosing accommodations.",
      vision:
        "By February 2027, Aaliyah will be on track to enroll in a four-year college, applying her own accommodations during exams, and using executive-function strategies (planner + weekly check-ins) without daily prompting.",
      plaafp:
        "Reading (WJ-IV, Jan 2026): broad reading SS 88 (21st %ile); reading fluency SS 84 (14th %ile). Independently reads grade-level texts at ~120 wpm with comprehension that drops on multi-paragraph passages without scaffolds. Math (WJ-IV): calculation SS 102 (55th %ile), applied problems SS 95 (37th %ile). Executive function (BRIEF-2 self-report): elevated on Plan/Organize (T=68) and Task Monitor (T=71). Strengths: persistence, peer collaboration, self-advocacy in 1:1 settings.",
      progressMeasurement:
        "Goals reviewed quarterly; data shared with family at each check-in. Reading fluency probes every 2 weeks. Self-advocacy goal observed weekly in SPED study skills. Annual review Feb 2027.",
      annualGoals: [
        {
          id: "goal-reading-fluency",
          text: "Given a grade-level expository passage of 300–500 words and 5 minutes, Aaliyah will read aloud at ≥150 wpm with ≤3 errors in 4 of 5 consecutive probes.",
          baseline: "120 wpm with 5–7 errors on grade-level expository (Jan 2026).",
          target: "≥150 wpm, ≤3 errors, 4 of 5 probes",
          measurementCadence: "Bi-weekly DIBELS/CBM probe; SPED teacher.",
          standardAlignment: "TX ELAR §110.36(b)(4); CCSS RI.10.10",
        },
        {
          id: "goal-self-advocacy",
          text: "In 4 of 5 weekly check-ins, Aaliyah will name (a) which accommodation she used, (b) which class period, and (c) whether it helped — without adult prompting.",
          baseline: "Names accommodation use in 1 of 5 weekly check-ins with prompting (Jan 2026).",
          target: "4 of 5 unprompted",
          measurementCadence: "Weekly study-skills log; SPED case manager.",
        },
        {
          id: "goal-exec-function",
          text: "Given a multi-week project syllabus, Aaliyah will independently break the project into ≥3 dated milestones in her planner within 2 school days of assignment, in 3 of 4 projects per quarter.",
          baseline: "Breaks projects into milestones with adult co-planning (Jan 2026).",
          target: "3 of 4 projects per quarter, independently",
          measurementCadence: "Quarterly planner review; SPED case manager.",
        },
      ],
      services: [
        {
          id: "svc-sped-reading",
          type: "Specialized academic instruction — reading fluency",
          minutesPerWeek: 90,
          frequency: "3 × 30 min",
          location: "SPED resource room",
          providerRole: "special_ed_teacher",
          startDate: "2026-02-16",
          endDate: "2027-02-15",
        },
        {
          id: "svc-study-skills",
          type: "Study skills + self-advocacy (group)",
          minutesPerWeek: 60,
          frequency: "2 × 30 min",
          location: "SPED study skills",
          providerRole: "special_ed_teacher",
          startDate: "2026-02-16",
          endDate: "2027-02-15",
        },
      ],
      accommodations: [
        {
          id: "acc-extended-time",
          text: "Extended time (1.5×) on classroom and district tests > 30 minutes.",
          scope: "All academic classes; district benchmarks.",
          rationale:
            "Reading-fluency deficit (PLAAFP); reduces decoding load on timed assessments.",
        },
        {
          id: "acc-chunked-text",
          text: "Long-form reading (>3 paragraphs) chunked with comprehension stops every 1–2 paragraphs.",
          scope: "ELAR, social studies, science.",
          rationale: "Supports comprehension on extended expository passages.",
        },
        {
          id: "acc-planner-checkin",
          text: "Weekly planner check-in with SPED case manager (Mondays).",
          scope: "All classes.",
          rationale: "Targets BRIEF-2 Plan/Organize elevation; pairs with exec-function goal.",
        },
      ],
      placement: {
        setting: "General education ≥80% of the school day with SPED resource pull-out for reading fluency + study skills.",
        lreNonparticipationPercentage: 14,
        lreExplanation:
          "Nonparticipation limited to 90 min/week reading instruction + 60 min/week study skills in the resource room. Decoding and pacing supports are not feasible in the gen-ed setting without modifying the core ELAR curriculum, which would lower expectations below grade level.",
      },
      transition: {
        postSecondaryGoals: [
          "Education: enroll in a four-year university or community college transfer program in the year after high school graduation.",
          "Employment: secure part-time campus employment compatible with class schedule within first college semester.",
          "Independent living: independently manage personal calendar, medications, and weekly budget by end of senior year.",
        ],
        transitionServices: [
          "College-prep tutoring 60 min/week (added by 2026-05-20 amendment by agreement per §300.324(a)(4)).",
          "Quarterly transition planning meeting with student, family, SPED case manager, school counselor.",
          "Self-advocacy training embedded in study-skills period (see annualGoals).",
        ],
        coursesOfStudy: [
          "Tenth grade 2026-27: English II Honors, Algebra II, Chemistry, World History, Spanish II, Study Skills (SPED), Elective.",
          "Junior + senior years to align with postsecondary education goal; minimum two college-credit courses by graduation.",
        ],
      },
    },
    // Federal §300.321 required IEP team signers: parent + LEA rep +
    // special-ed teacher. Demo state: CM has finalized the IEP and
    // the parent + SPED are waiting to countersign.
    signatureRequirements: [
      {
        partyId: "pat-rivera",
        role: "parent",
      },
      {
        partyId: "avery-singh",
        role: "lea_representative",
        signedAt: "2026-02-16",
        posture: "agree",
      },
      {
        partyId: "sam-davies",
        role: "special_ed_teacher",
      },
    ],
  },

  // ─── Supporting docs across the demo caseload ────────────────────
  // Ji-min — overdue review: an old meeting notice that ran without
  // a follow-up, and a procedural-safeguards copy from last cycle.
  "doc-mtg-notice-jimin-2025": {
    id: "doc-mtg-notice-jimin-2025",
    matterId: "matter-jimin",
    type: "meeting_notice",
    title: "Annual IEP meeting notice — May 2025",
    state: "finalized",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2025-05-12",
    previewLine: "Held 2025-05-20 at Riverstone Prep. Annual IEP for 2025-26.",
    body: {
      purpose:
        "Annual review of Ji-min's IEP for the 2025–26 school year. We'll go over Ji-min's progress on current goals, the team's vision for the year ahead, and what services and supports will be in place.",
      dateTime: "May 20, 2025 at 3:30 PM",
      location:
        "Riverstone Prep, Room 214 (conference room next to the main office). A Google Meet link will be sent the morning of the meeting if you'd prefer to join remotely.",
      requiredAttendees:
        "Casey Liu (case manager), Sam Davies (special-ed teacher), Mr. Reyes (Ji-min's general-ed math teacher), Dr. Priya Chen (school psychologist), and you. Avery Singh (administrator) may attend if disciplinary or placement decisions come up.",
      alternativeMeans:
        "If 3:30 doesn't work, please call Casey at (555) 234-1122 by May 15 to reschedule. You can also join by video — reply to the notice email to request a link.",
      parentRights:
        "You have the right to bring anyone with knowledge or expertise about Ji-min (an advocate, family member, outside professional). You have the right to interpretation or translation services — let us know by May 15 and we'll arrange them. Your full procedural-safeguards copy is attached separately.",
      parentRequestedItems:
        "You asked us to discuss math placement specifically — we'll have last quarter's CBM data and Mr. Reyes's grade-book ready.",
      stateAssessmentNotice:
        "This is the annual where we decide whether Ji-min will take the general state assessment with accommodations or the alternate assessment. Please be ready to discuss; the team will recommend based on the present-levels data.",
    },
  },
  "doc-procedural-jimin-2025": {
    id: "doc-procedural-jimin-2025",
    matterId: "matter-jimin",
    type: "procedural_safeguards",
    title: "Notice of Procedural Safeguards (May 2025)",
    state: "finalized",
    source: "state",
    authorPartyId: "avery-singh",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2025-05-12",
    previewLine:
      "State-issued parent rights notice. Sent with the annual meeting notice per §300.504.",
  },

  // Diego — annual review THIS week: meeting notice + draft PWN
  // explaining the proposed continuation of services.
  "doc-mtg-notice-diego-2026": {
    id: "doc-mtg-notice-diego-2026",
    matterId: "matter-diego",
    type: "meeting_notice",
    title: "Annual IEP meeting notice — June 1, 2026",
    state: "sent",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2026-05-24",
    previewLine:
      "Mon June 1, 9:30am, Mariposa conference room. Annual IEP for 2026-27.",
  },
  "doc-pwn-diego-draft": {
    id: "doc-pwn-diego-draft",
    matterId: "matter-diego",
    type: "pwn",
    title: "Draft PWN — proposed continuation of services",
    state: "drafted",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2026-05-26",
    previewLine:
      "Drafted ahead of the June 1 meeting. Proposes continuing current service minutes; rewriting one social-skills goal.",
    body: {
      proposedAction:
        "Continue current pull-out specialized academic instruction in reading (5×30 min/wk) and math (3×30 min/wk). Rewrite goal §2.1 (self-advocacy) based on Q4 progress data showing the current target was met early.",
      reasonForAction:
        "Quarterly progress data shows Diego is on track in reading and math; self-advocacy data is mixed, suggesting the goal needs sharper criteria.",
      evaluationSources:
        "Quarterly progress reports (Sep / Dec / Mar / Jun 2025-26); curriculum-based measurements; SPED teacher observations.",
      proceduralSafeguards:
        "The Notice of Procedural Safeguards (state-issued) was provided with this notice and reviewed with the family by phone on 2026-05-26.",
      parentResources:
        "Maria Lopez, district Parent Liaison, M–F 8–4 at (555) 010-7733; the state Parent Training & Information Center (PTI); and an interpreter on request for the June 1 meeting.",
      alternativesConsidered:
        "(1) Reduce pull-out minutes — rejected; data shows the current dose is what's working. (2) Maintain self-advocacy goal as-is — rejected; needs measurable criteria.",
      otherFactors:
        "None beyond the progress data above; the family expressed agreement in principle at the last check-in.",
    },
  },

  // Yusuf — annual + 3-yr reeval: REED notice + consent to reevaluate.
  "doc-reed-yusuf": {
    id: "doc-reed-yusuf",
    matterId: "matter-yusuf",
    type: "reed",
    title: "Review of Existing Evaluation Data (REED) — Yusuf",
    state: "in_review",
    source: "district",
    authorPartyId: "priya-chen",
    recipientPartyIds: ["pat-rivera", "casey-liu"],
    updatedAt: "2026-05-23",
    previewLine:
      "REED plan for the triennial reevaluation. Lists existing data + proposed additional assessments + testing windows.",
  },
  "doc-consent-reeval-yusuf": {
    id: "doc-consent-reeval-yusuf",
    matterId: "matter-yusuf",
    type: "consent_evaluation",
    title: "Consent to Reevaluate — Yusuf",
    state: "draft",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2026-05-25",
    previewLine:
      "Parent consent required before testing begins (§300.300(c)). Awaiting Pat's signature.",
  },

  // Aiyana — transfer-in: the prior district's IEP as a received doc,
  // marked source=district but recorded as transferred-in.
  "doc-prior-iep-aiyana": {
    id: "doc-prior-iep-aiyana",
    matterId: "matter-aiyana",
    type: "iep",
    title: "Prior IEP — Window Rock USD (signed 02/04/2026)",
    state: "finalized",
    source: "district",
    authorPartyId: "party-system",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2026-02-04",
    previewLine:
      "Aiyana's IEP from Window Rock USD. Carrying through under §300.323(e) until Mariposa adopts or convenes.",
    body: {
      effectiveFrom: "2026-02-04",
      effectiveTo: "2027-02-03",
      amendmentReason: "annual_review",
      stateExtensions: {
        transferredFrom: "Window Rock USD",
      },
    },
  },

  // Aaliyah — transition planning: a transition-plan doc + a draft
  // amendment-by-agreement note proposing the college-prep tutoring
  // addition.
  "doc-mtg-notice-yusuf-2026-draft": {
    id: "doc-mtg-notice-yusuf-2026-draft",
    matterId: "matter-yusuf",
    type: "meeting_notice",
    title: "Reevaluation meeting notice — June 2026 (draft)",
    state: "drafted",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2026-05-22",
    previewLine:
      "Drafted 2026-05-22 — Casey is composing the §300.322(b) fields before sending.",
    body: {
      // Link to Yusuf's 2026 ARD so meeting-notice.send can advance
      // both the notice doc and the ARD workflow in one click.
      iepWorkflowId: "wf-yusuf-ard-2026",
      purpose:
        "Triennial reevaluation meeting to determine whether Yusuf continues to qualify for special education services and, if so, whether his current IEP services need to change.",
    },
  },

  "doc-mtg-notice-aaliyah-2026": {
    id: "doc-mtg-notice-aaliyah-2026",
    matterId: "matter-aaliyah",
    type: "meeting_notice",
    title: "Annual ARD meeting notice — Feb 2026",
    state: "finalized",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2026-01-28",
    previewLine:
      "Meeting held 2026-02-12. Notice sent 2026-01-28; reviewed at the meeting.",
    body: {
      purpose:
        "Annual review of Aaliyah's IEP for the 2026–27 school year. We'll review her progress on current goals, discuss transition planning (Aaliyah turns 16 next year), and update her services + accommodations for tenth grade.",
      dateTime: "February 12, 2026 at 4:00 PM",
      location:
        "Riverstone Prep High School, Room 322 (the small conference room across from the counseling office). Aaliyah is welcome to attend — and we recommend she does, since this year's IEP includes transition planning.",
      requiredAttendees:
        "Casey Liu (case manager), Sam Davies (special-ed teacher), Mr. Park (Aaliyah's tenth-grade English teacher), Dr. Priya Chen (school psychologist), Avery Singh (administrator), Aaliyah, and you. Please let us know by Feb 8 if anyone else should be there (an advocate, outside therapist, family member).",
      alternativeMeans:
        "If 4:00 PM doesn't work, please call Casey at (555) 234-1122 by Feb 8 to reschedule — we can move it to a morning or late-afternoon slot. You can also join by video; reply to this email for a Google Meet link.",
      parentRights:
        "You have the right to bring anyone with knowledge or expertise about Aaliyah. You have the right to interpretation or translation services (let us know by Feb 5). You have the right to a copy of any evaluation or assessment results we'll discuss — we'll send those separately before the meeting. Your full procedural-safeguards copy is attached as a separate document.",
      parentRequestedItems:
        "You asked us to specifically discuss adding college-prep tutoring as a related service. We'll bring last quarter's progress data on Aaliyah's reading-fluency and exec-function goals so we can decide together whether tutoring fits the goal structure.",
      stateAssessmentNotice:
        "This is the year we decide how Aaliyah will participate in next spring's state assessment (general assessment with accommodations vs alternate assessment). Based on her current academic levels, the team will recommend the general assessment with the accommodations already in her IEP — but the choice is the team's, including you.",
    },
  },

  "doc-transition-aaliyah": {
    id: "doc-transition-aaliyah",
    matterId: "matter-aaliyah",
    type: "transition_plan",
    title: "Transition Plan — postsecondary goals + services",
    state: "finalized",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2026-02-16",
    previewLine:
      "§300.320(b) — postsecondary goals (education, employment, independent living) + courses of study + transition services.",
  },
  "doc-pwn-aaliyah-amendment": {
    id: "doc-pwn-aaliyah-amendment",
    matterId: "matter-aaliyah",
    type: "pwn",
    title: "Draft PWN — add college-prep tutoring (amendment)",
    state: "drafted",
    source: "district",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    updatedAt: "2026-03-24",
    previewLine:
      "Proposes amending Aaliyah's IEP to add 60 min/week of college-prep tutoring as a transition service. Pending parent consent under §300.324(a)(4).",
    body: {
      proposedAction:
        "Amend Aaliyah's IEP to add 60 min/week of college-prep tutoring as a transition service per §300.320(b).",
      reasonForAction:
        "Family + student requested this addition; aligns with Aaliyah's postsecondary goal of 4-year college enrollment.",
      evaluationSources:
        "Transition assessment (March 2026); team meeting notes; family input.",
      proceduralSafeguards:
        "The Notice of Procedural Safeguards (state-issued) accompanies this notice; the family was reminded that consent to this amendment is voluntary and may be revoked.",
      parentResources:
        "Maria Lopez, district Parent Liaison, at (555) 010-7733; the state Parent Training & Information Center (PTI); and the high-school transition counselor.",
      alternativesConsidered:
        "(1) Wait for annual review — rejected; the family requested action sooner. (2) Convene a meeting — available if parent prefers; otherwise consent-by-agreement.",
      otherFactors:
        "Student is a participating member of the IEP team and supports the addition; no other factors bear on the proposal.",
    },
  },
};

export const MATTERS: Record<string, MatterIdentity> = {
  "demo-001": {
    id: "demo-001",
    type: "student",
    title: "Jasmine Regina Bailey",
    grade: "Seventh grade",
    school: "Riverstone Prep Public Middle School",
    summary:
      "Annual Review completed 12/09/2025; team developed enclosed IEP for continued support and services. PWN sent 12/10/2025 with IEP, Placement Consent, and Procedural Safeguards. Parent return due 01/09/2026; services begin once signed consent is received. Parent concern: grades and ability to keep up with grade-level work. Next reevaluation due 12/17/2027.",
    status: [
      { label: "Consent due Jan 9, 2026", tone: "warn" },
      { label: "Annual review Dec 8, 2026", tone: "info" },
      { label: "3-yr reeval Dec 17, 2027", tone: "muted" },
    ],
    partyIds: [
      "party-jasmine",
      "party-jennifer",
      "party-marisol",
      "party-tasha",
      "party-adriana",
    ],
    importantDates: [
      { label: "PWN return due", date: "2026-01-09", tone: "warn" },
      { label: "Annual review", date: "2026-12-08", tone: "info" },
      { label: "Three-year reevaluation", date: "2027-12-17", tone: "muted" },
    ],
    documentIds: [
      "doc-pwn-draft",
      "doc-pwn-1210",
      "doc-iep-2025",
      "doc-consent-placement",
      "doc-admin-data",
      "doc-procedural-safeguards",
      "doc-meeting-notes-1209",
      "doc-modified-lesson-community",
      "doc-msg-1215",
    ],
    lastEligibilityDeterminedAt: "2024-12-17",
  },
  // ── Demo caseload — varied deadline profiles to exercise every
  //    dashboard bucket. Dates are anchored to a notional "today"
  //    around 2026-05-27 (the iteration's working date).
  "matter-jimin": {
    id: "matter-jimin",
    type: "student",
    title: "Ji-min Park",
    grade: "Eighth grade",
    school: "Riverstone Prep Public Middle School",
    summary:
      "Annual review LATE — IEP expired 2026-05-24. Casey needs to convene the team immediately to avoid a stale plan in effect.",
    status: [
      { label: "Annual review overdue", tone: "warn" },
    ],
    partyIds: ["pat-rivera", "casey-liu", "sam-davies"],
    importantDates: [],
    documentIds: [
      "doc-iep-jimin",
      "doc-mtg-notice-jimin-2025",
      "doc-procedural-jimin-2025",
    ],
    lastEligibilityDeterminedAt: "2023-09-10",
  },
  "matter-diego": {
    id: "matter-diego",
    type: "student",
    title: "Diego Vásquez",
    grade: "Fourth grade",
    school: "Mariposa Elementary",
    summary:
      "Annual review scheduled — IEP expires in 5 days. Notice already sent; meeting on the calendar.",
    status: [
      { label: "Annual review this week", tone: "warn" },
    ],
    partyIds: ["pat-rivera", "casey-liu", "sam-davies"],
    importantDates: [],
    documentIds: [
      "doc-iep-diego",
      "doc-mtg-notice-diego-2026",
      "doc-pwn-diego-draft",
    ],
    lastEligibilityDeterminedAt: "2024-03-15",
  },
  "matter-yusuf": {
    id: "matter-yusuf",
    type: "student",
    title: "Yusuf Karim",
    grade: "Sixth grade",
    school: "Mariposa Elementary",
    summary:
      "Annual review approaching (22 days) — three-year reevaluation also approaches (~30 days). Stack both to avoid two meetings.",
    status: [
      { label: "Annual review this month", tone: "info" },
      { label: "3-yr reeval this month", tone: "info" },
    ],
    partyIds: ["pat-rivera", "casey-liu"],
    importantDates: [],
    documentIds: [
      "doc-iep-yusuf",
      "doc-reed-yusuf",
      "doc-consent-reeval-yusuf",
      "doc-mtg-notice-yusuf-2026-draft",
    ],
    lastEligibilityDeterminedAt: "2023-06-26",
  },
  "matter-aiyana": {
    id: "matter-aiyana",
    type: "student",
    title: "Aiyana Begay",
    grade: "Second grade",
    school: "Mariposa Elementary",
    summary:
      "Transferred in from Window Rock USD carrying an IEP signed 2026-02-04. Comparable services running through 2026-06-03. Adopt or convene by then.",
    status: [
      { label: "Transfer-in stopgap", tone: "warn" },
    ],
    partyIds: ["pat-rivera", "casey-liu"],
    importantDates: [],
    documentIds: ["doc-prior-iep-aiyana"],
    transferIn: {
      priorDistrict: "Window Rock USD",
      priorIepDate: "2026-02-04",
      receivedAt: "2026-05-04",
      stopgapEndsAt: "2026-06-03",
    },
  },
  "matter-aaliyah": {
    id: "matter-aaliyah",
    type: "student",
    title: "Aaliyah Johnson",
    grade: "Tenth grade",
    school: "Riverstone Prep High School",
    summary:
      "IEP active through Feb 2027. Transition planning underway. Next annual review well in advance of the 16-year-old transition-plan trigger.",
    status: [
      { label: "Annual review Feb 2027", tone: "muted" },
    ],
    partyIds: ["pat-rivera", "casey-liu", "sam-davies"],
    importantDates: [],
    documentIds: [
      "doc-iep-aaliyah",
      "doc-mtg-notice-aaliyah-2026",
      "doc-transition-aaliyah",
      "doc-pwn-aaliyah-amendment",
    ],
    lastEligibilityDeterminedAt: "2024-08-15",
  },
};

export function getMatter(id: string): MatterIdentity | undefined {
  return MATTERS[id];
}

export function listMatters(): readonly MatterIdentity[] {
  return Object.values(MATTERS);
}

export function getParty(id: string): Party | undefined {
  return PARTIES[id];
}

interface DocumentMutationOverlay {
  readonly state?: DocumentSummary["state"];
  readonly updatedAt?: string;
}

const overlayKey = "__plugin2_documentOverlay" as const;
declare global {
  var __plugin2_documentOverlay:
    | Map<string, DocumentMutationOverlay>
    | undefined;
}

function getOverlayStore(): Map<string, DocumentMutationOverlay> {
  const existing = (globalThis as Record<string, unknown>)[overlayKey];
  if (existing instanceof Map) {
    return existing as Map<string, DocumentMutationOverlay>;
  }
  const fresh = new Map<string, DocumentMutationOverlay>();
  (globalThis as Record<string, unknown>)[overlayKey] = fresh;
  return fresh;
}

export function getDocument(id: string): DocumentSummary | undefined {
  const seed = DOCUMENTS[id];
  if (seed === undefined) return undefined;
  const overlay = getOverlayStore().get(id);
  if (overlay === undefined) return seed;
  return {
    ...seed,
    ...(overlay.state !== undefined ? { state: overlay.state } : {}),
    ...(overlay.updatedAt !== undefined
      ? { updatedAt: overlay.updatedAt }
      : {}),
  };
}

export function getDocumentsByIds(
  ids: readonly string[],
): readonly DocumentSummary[] {
  return ids
    .map((id) => getDocument(id))
    .filter((d): d is DocumentSummary => d !== undefined);
}

export function setDocumentOverlay(
  id: string,
  overlay: DocumentMutationOverlay,
): void {
  const store = getOverlayStore();
  const existing = store.get(id) ?? {};
  store.set(id, { ...existing, ...overlay });
}

export function getPartiesByIds(ids: readonly string[]): readonly Party[] {
  return ids
    .map((id) => PARTIES[id])
    .filter((p): p is Party => p !== undefined);
}

export const ACTIVITY_BY_DOC: Record<
  string,
  Omit<ActivityItem, "recordId">
> = {
  "doc-pwn-1210": {
    eventId: "pwn.sent",
    pluginId: "pwn",
    outcome: "success",
    at: "2025-12-10T14:30:00Z",
    actorPartyId: "party-tasha",
    summary: "Sent Notice of Proposed Action to Jennifer Bailey",
    documentId: "doc-pwn-1210",
  },
  "doc-iep-2025": {
    eventId: "iep.created",
    pluginId: "iep",
    outcome: "success",
    at: "2025-12-09T16:00:00Z",
    actorPartyId: "party-marisol",
    summary: "Created Annual IEP for 2025–2026 school year",
    documentId: "doc-iep-2025",
  },
  "doc-consent-placement": {
    eventId: "consent.drafted",
    pluginId: "consent",
    outcome: "success",
    at: "2025-12-10T14:25:00Z",
    actorPartyId: "party-marisol",
    summary: "Drafted IEP & Placement Consent Form",
    documentId: "doc-consent-placement",
  },
  "doc-admin-data": {
    eventId: "administrative_data.finalized",
    pluginId: "administrative",
    outcome: "success",
    at: "2025-12-09T15:50:00Z",
    actorPartyId: "party-marisol",
    summary: "Finalized Administrative Data Sheet at Annual Review",
    documentId: "doc-admin-data",
  },
  "doc-procedural-safeguards": {
    eventId: "procedural_safeguards.sent",
    pluginId: "procedural-safeguards",
    outcome: "success",
    at: "2025-12-09T17:00:00Z",
    actorPartyId: "party-tasha",
    summary:
      "Sent Notice of Procedural Safeguards to Jennifer Bailey",
    documentId: "doc-procedural-safeguards",
  },
  "doc-meeting-notes-1209": {
    eventId: "meeting_notes.finalized",
    pluginId: "meetings",
    outcome: "success",
    at: "2025-12-09T15:45:00Z",
    actorPartyId: "party-marisol",
    summary: "Finalized Annual Review meeting notes",
    documentId: "doc-meeting-notes-1209",
  },
  "doc-modified-lesson-community": {
    eventId: "modified_lesson.generated",
    pluginId: "curriculum",
    outcome: "success",
    at: "2026-05-24T20:15:00Z",
    actorPartyId: "party-marisol",
    summary:
      "Generated modified lesson 'What is community?' for Jasmine",
    documentId: "doc-modified-lesson-community",
  },
  "doc-msg-1215": {
    eventId: "message.received",
    pluginId: "messages",
    outcome: "success",
    at: "2025-12-15T09:12:00Z",
    actorPartyId: "party-jennifer",
    summary: "Parent asked: when does Jasmine start her new accommodations?",
    documentId: "doc-msg-1215",
  },

  // ── Demo caseload activity ───────────────────────────────────────
  "doc-iep-jimin": {
    eventId: "iep.finalized",
    pluginId: "iep",
    outcome: "success",
    at: "2025-05-25T16:00:00Z",
    actorPartyId: "casey-liu",
    summary: "Finalized Annual IEP for 2025-26",
    documentId: "doc-iep-jimin",
  },
  "doc-mtg-notice-jimin-2025": {
    eventId: "meeting_notice.sent",
    pluginId: "meetings",
    outcome: "success",
    at: "2025-05-12T10:30:00Z",
    actorPartyId: "casey-liu",
    summary: "Sent meeting notice for annual review (Ji-min Park)",
    documentId: "doc-mtg-notice-jimin-2025",
  },
  "doc-iep-diego": {
    eventId: "iep.finalized",
    pluginId: "iep",
    outcome: "success",
    at: "2025-06-02T15:30:00Z",
    actorPartyId: "casey-liu",
    summary: "Finalized Annual IEP for 2025-26",
    documentId: "doc-iep-diego",
  },
  "doc-mtg-notice-diego-2026": {
    eventId: "meeting_notice.sent",
    pluginId: "meetings",
    outcome: "success",
    at: "2026-05-24T11:00:00Z",
    actorPartyId: "casey-liu",
    summary: "Sent meeting notice for annual review (Diego — June 1)",
    documentId: "doc-mtg-notice-diego-2026",
  },
  "doc-pwn-diego-draft": {
    eventId: "pwn.drafted",
    pluginId: "pwn",
    outcome: "success",
    at: "2026-05-26T13:00:00Z",
    actorPartyId: "casey-liu",
    summary: "Drafted PWN proposing continued services + goal rewrite",
    documentId: "doc-pwn-diego-draft",
  },
  "doc-iep-yusuf": {
    eventId: "iep.finalized",
    pluginId: "iep",
    outcome: "success",
    at: "2025-06-18T15:00:00Z",
    actorPartyId: "casey-liu",
    summary: "Finalized Annual IEP for 2025-26",
    documentId: "doc-iep-yusuf",
  },
  "doc-reed-yusuf": {
    eventId: "reed.drafted",
    pluginId: "iep",
    outcome: "success",
    at: "2026-05-23T13:30:00Z",
    actorPartyId: "priya-chen",
    summary: "Drafted REED plan for Yusuf's triennial reevaluation",
    documentId: "doc-reed-yusuf",
  },
  "doc-consent-reeval-yusuf": {
    eventId: "consent.drafted",
    pluginId: "iep",
    outcome: "success",
    at: "2026-05-25T09:00:00Z",
    actorPartyId: "casey-liu",
    summary: "Drafted Consent to Reevaluate (awaiting parent signature)",
    documentId: "doc-consent-reeval-yusuf",
  },
  "doc-prior-iep-aiyana": {
    eventId: "iep.received",
    pluginId: "iep",
    outcome: "success",
    at: "2026-05-04T08:45:00Z",
    actorPartyId: "party-system",
    summary: "Received prior IEP from Window Rock USD (transfer-in)",
    documentId: "doc-prior-iep-aiyana",
  },
  "doc-iep-aaliyah": {
    eventId: "iep.finalized",
    pluginId: "iep",
    outcome: "success",
    at: "2026-02-16T15:30:00Z",
    actorPartyId: "casey-liu",
    summary: "Finalized Annual IEP for 2026-27 with transition plan",
    documentId: "doc-iep-aaliyah",
  },
  "doc-transition-aaliyah": {
    eventId: "transition_plan.finalized",
    pluginId: "iep",
    outcome: "success",
    at: "2026-02-16T16:00:00Z",
    actorPartyId: "casey-liu",
    summary: "Finalized transition plan (postsecondary goals + services)",
    documentId: "doc-transition-aaliyah",
  },
  "doc-pwn-aaliyah-amendment": {
    eventId: "pwn.drafted",
    pluginId: "pwn",
    outcome: "success",
    at: "2026-03-24T14:15:00Z",
    actorPartyId: "casey-liu",
    summary:
      "Drafted PWN for amendment by agreement (add college-prep tutoring)",
    documentId: "doc-pwn-aaliyah-amendment",
  },
};

export function deriveActivityForMatter(
  matterId: string,
): readonly ActivityItem[] {
  const matter = MATTERS[matterId];
  if (matter === undefined) return [];
  const items = matter.documentIds.flatMap((docId, idx) => {
    const template = ACTIVITY_BY_DOC[docId];
    if (template === undefined) return [];
    const href =
      template.documentId !== undefined
        ? `/matters/${matterId}/documents/${template.documentId}`
        : `/people/${template.actorPartyId}`;
    return [
      {
        ...template,
        recordId: `activity-${matterId}-${String(idx)}-${docId}`,
        href,
      },
    ];
  });
  return items.sort((a, b) => (a.at < b.at ? 1 : -1));
}

export type PersonaKindForDisplay =
  | "case_manager"
  | "special_ed_teacher"
  | "gen_ed_teacher"
  | "evaluator"
  | "administrator"
  | "family"
  | "student"
  | "auditor"
  | "related_service_provider";

export interface MatterDisplay {
  readonly summary: string;
  readonly status: readonly MatterStatusPill[];
  readonly importantDates: readonly ImportantDate[];
}

export function getMatterDisplay(
  matter: MatterIdentity,
  _personaKind: PersonaKindForDisplay | null,
): MatterDisplay {
  return {
    summary: matter.summary,
    status: matter.status,
    importantDates: matter.importantDates,
  };
}
