import type {
  ChallengeCitation,
  ChallengeContext,
  DifferentiationPack,
  DifferentiationRunInput,
  GuardrailResult,
  InstructionalEvidence,
} from "./schemas";

function uniqueCitations(citations: ChallengeCitation[]): ChallengeCitation[] {
  return Array.from(
    citations.reduce((map, citation) => map.set(citation.id, citation), new Map()),
    ([, citation]) => citation,
  );
}

function pickEvidence(
  evidence: InstructionalEvidence[],
  preferredIdPart: string,
): ChallengeCitation {
  if (evidence.length === 0) {
    throw new Error(
      "buildDifferentiationPack requires at least one InstructionalEvidence entry; received an empty list. The deterministic fallback assumes the FALLBACK_EVIDENCE pool is always available — if a caller is providing its own evidence list, it must be non-empty.",
    );
  }
  return (
    evidence.find((item) => item.citation.id.includes(preferredIdPart))
      ?.citation ?? evidence[0].citation
  );
}

export function buildDifferentiationPack({
  context,
  evidence,
  input,
  sanitizedTeacherNotes,
  guardrailResults,
}: {
  context: ChallengeContext;
  evidence: InstructionalEvidence[];
  input: DifferentiationRunInput;
  sanitizedTeacherNotes: string;
  guardrailResults: GuardrailResult[];
}): DifferentiationPack {
  const readingEvidence = pickEvidence(evidence, "reading");
  const udlEvidence = pickEvidence(evidence, "udl");
  const behaviorEvidence = pickEvidence(evidence, "behavior");
  const progressEvidence = pickEvidence(evidence, "dbi");
  const allCitations = uniqueCitations([
    ...context.student.citations,
    ...context.lesson.citations,
    ...evidence.map((item) => item.citation),
  ]);

  const pack: DifferentiationPack = {
    studentSnapshot: {
      displayName: context.student.displayName,
      grade: context.student.grade,
      relevantNeeds: context.student.needs,
    },
    lessonSnapshot: {
      title: context.lesson.title,
      standard: context.lesson.standard,
      relevantDemands: context.lesson.demands,
    },
    recommendations: [
      {
        id: "rec:prebrief-chunk",
        title: "Pre-brief the reading path and chunk the lesson",
        classroomMove:
          "Use a two-minute private check-in before the lesson, then split the reading into visible paragraph sets with a pause/plan/proceed checklist.",
        teacherActions: [
          "Preview the purpose for reading and pronounce the vocabulary before whole-class reading begins.",
          "Mark the lesson copy with three stopping points: claim, definition/example, and why it matters.",
          "Offer a planned choice: stay in whole group with a front-seat check-in or join a small group for the first reading chunk.",
        ],
        studentSupports: [
          "A one-page lesson map with boxes for claim, details, and definition.",
          "A discreet break card tied to a return task: underline one detail, then rejoin.",
        ],
        rationale:
          "This preserves the grade-level text and RI.7.2 target while reducing stamina, initiation, and avoidance barriers.",
        timeWindow: "Before reading and during the first 15 minutes",
        citations: [
          "iep:academics",
          "iep:accommodations",
          "lesson:pacing",
          readingEvidence.id,
        ],
      },
      {
        id: "rec:question-ladder",
        title: "Convert during-reading questions into a comprehension ladder",
        classroomMove:
          "Ask literal detail questions first, then bridge to inference with a claim-evidence-explain organizer.",
        teacherActions: [
          "For each stop, name the question type aloud: literal, central idea, or inference.",
          "Model one annotation using the exact prompt focus before students annotate independently.",
          "Let Jasmine answer one literal item orally before writing the inference item.",
        ],
        studentSupports: [
          "Annotation code: C for claim, D for detail, V for vocabulary, ? for confusion.",
          "Sentence frames: 'Lowe means...', 'One detail that shows this is...', 'This matters because...'.",
        ],
        rationale:
          "The ladder targets literal comprehension, inference, evidence selection, and analysis without lowering the standard.",
        timeWindow: "During-reading questions",
        citations: [
          "iep:ela-goal",
          "lesson:during-reading",
          readingEvidence.id,
          udlEvidence.id,
        ],
      },
      {
        id: "rec:independent-practice-output",
        title: "Keep the assessment target and scaffold the output",
        classroomMove:
          "Use the same multiple-choice and short-response tasks, but provide a checklist and organizer that guide evidence selection and paragraph construction.",
        teacherActions: [
          "For multiple choice, prompt students to underline the part of the option that matches the central idea.",
          "For the short response, require the same answer, vocabulary, and two details, but provide boxes for claim, evidence 1, evidence 2, and analysis.",
          "Schedule a quick midpoint check-in before the writing task becomes independent.",
        ],
        studentSupports: [
          "A claim/evidence/analysis organizer.",
          "A self-checklist aligned to the prompt rather than a separate simplified task.",
        ],
        rationale:
          "The product changes the route to expression, not the RI.7.2 expectation.",
        timeWindow: "Independent practice",
        citations: [
          "iep:accommodations",
          "iep:ela-goal",
          "lesson:independent-practice",
          udlEvidence.id,
        ],
      },
      {
        id: "rec:discussion-regulation",
        title: "Make discussion predictable and low-risk",
        classroomMove:
          "Assign a partner role, rehearse one response, and use a re-entry routine if frustration or withdrawal shows up.",
        teacherActions: [
          "Give Jasmine the role of evidence finder or first paraphraser before open discussion.",
          "Let her rehearse one answer with the teacher or partner before sharing.",
          "If she lowers her head or requests to leave, cue the planned calming strategy and return with a single concrete task.",
        ],
        studentSupports: [
          "Discussion stem: 'In one community I am part of, courteous behavior looks like...'.",
          "Return-to-task cue: 'Pick one detail, tell your partner, then write one sentence.'",
        ],
        rationale:
          "Predictable social participation supports self-regulation while preserving access to academic discussion.",
        timeWindow: "Student-led discussion",
        citations: [
          "iep:self-regulation-goal",
          "lesson:discussion",
          behaviorEvidence.id,
          "iep:services",
        ],
      },
    ],
    accommodationMap: [
      {
        iepAccommodation: "Repeat directions and reminders to pause, plan, proceed.",
        lessonImplementation:
          "Post the four lesson phases and give a verbal cue at each transition: read, annotate, answer, discuss.",
        citations: ["iep:accommodations", "lesson:pacing"],
      },
      {
        iepAccommodation: "Reference sheets, graphic organizers, and checklists.",
        lessonImplementation:
          "Use the central idea organizer and short-response checklist for the independent prompt.",
        citations: ["iep:accommodations", "lesson:independent-practice"],
      },
      {
        iepAccommodation: "Frequent breaks, scheduled breaks, and 1:1 check-ins.",
        lessonImplementation:
          "Schedule a check-in after the first reading chunk and a short reset before independent writing.",
        citations: ["iep:accommodations", "iep:self-regulation-goal"],
      },
      {
        iepAccommodation: "Small group as needed.",
        lessonImplementation:
          "Offer small-group reading for the first paragraph set while keeping the same text and questions.",
        citations: ["iep:accommodations", "lesson:pacing"],
      },
    ],
    teacherScript: [
      "Before reading: 'Today we are tracking Lowe's definition of community. Your job is to find the claim and two details that explain it.'",
      "During reading: 'First answer what the text says. Then we will answer what it means.'",
      "Before independent practice: 'Use the organizer to build your answer. The organizer is a support; the thinking target is the same.'",
      "If frustration appears: 'Take the planned reset. When you return, underline one detail and I will check in.'",
    ],
    discussionSupports: [
      "Give the discussion questions in advance and let Jasmine mark one she is willing to answer.",
      "Use partner rehearsal before whole-group sharing.",
      "Offer a role that supports belonging without forcing immediate public performance.",
    ],
    assessmentAlternatives: [
      {
        originalTask:
          "Multiple-choice questions about author purpose, central idea evidence, vocabulary, and paragraph function.",
        accessibleAlternative:
          "Same questions with annotation marks beside the relevant paragraph and an elimination checklist.",
        preservesStandard: true,
        citations: ["lesson:independent-practice", "iep:accommodations"],
      },
      {
        originalTask:
          "Short response explaining what Lowe means by identity-forming narrative using vocabulary and two details.",
        accessibleAlternative:
          "Same response target using a claim/evidence/analysis organizer and sentence stems.",
        preservesStandard: true,
        citations: ["lesson:independent-practice", "iep:ela-goal"],
      },
    ],
    progressMonitoring: [
      "Collect the organizer and mark whether Jasmine identified the claim, selected two relevant details, and explained how the details connect.",
      "Track whether she used a support before disengagement and whether she returned to task after a reset.",
      "Use the exit response as one data point toward literal/inferential comprehension and evidence-writing objectives.",
      `Use progress data during team review; do not treat this classroom plan as a service, placement, or legal ${input.jurisdiction === "ALL" ? "determination" : `${input.jurisdiction} determination`}.`,
      `Reference ${progressEvidence.title} if the team needs a data-based intensification conversation.`,
    ],
    teacherNotesUsed: sanitizedTeacherNotes || undefined,
    citations: allCitations,
    guardrailResults,
  };

  return pack;
}
