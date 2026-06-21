import { execFile } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { PDFParse } from "pdf-parse";
import type {
  ChallengeCitation,
  ChallengeContext,
  ChallengePage,
  LessonProfile,
  StudentProfile,
} from "./schemas";

const IEP_TITLE = "Jasmine IEP challenge document";
const LESSON_TITLE = "What is 'community' and why is it important?";
const execFileAsync = promisify(execFile);

// Accept both the original extensionless names from the challenge repo
// (`iep`, `lesson`) and the .pdf-suffixed names some users prefer.
function hasChallengePdf(root: string, document: "iep" | "lesson"): boolean {
  return (
    existsSync(path.join(root, document)) ||
    existsSync(path.join(root, `${document}.pdf`))
  );
}

function isChallengeRoot(candidate: string): boolean {
  return (
    hasChallengePdf(candidate, "iep") && hasChallengePdf(candidate, "lesson")
  );
}

function scanForChallengeRoot(searchRoot: string): string | null {
  try {
    const entries = readdirSync(searchRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const candidate = path.join(searchRoot, entry.name);
      if (isChallengeRoot(candidate)) return candidate;
    }
  } catch {
    // searchRoot does not exist or is not readable — caller falls back.
  }
  return null;
}

function resolveChallengePdf(
  root: string,
  document: "iep" | "lesson",
): string | null {
  const bare = path.join(root, document);
  if (existsSync(bare)) return bare;
  const withExt = path.join(root, `${document}.pdf`);
  if (existsSync(withExt)) return withExt;
  return null;
}

function findChallengeRoot(): string {
  const envRoot = process.env.IEP_CHALLENGE_DIR;
  if (envRoot && isChallengeRoot(envRoot)) return envRoot;

  // Scan likely repo roots for any sibling directory that contains both
  // an `iep` and a `lesson` source document. Content-based discovery so
  // the lookup does not depend on a specific directory name.
  const searchRoots = [
    path.resolve(process.cwd(), "../.."),
    path.resolve(process.cwd(), ".."),
    process.cwd(),
  ];
  for (const searchRoot of searchRoots) {
    const found = scanForChallengeRoot(searchRoot);
    if (found) return found;
  }

  return envRoot ?? path.resolve(process.cwd(), "..");
}

async function parsePdfPages(
  filePath: string,
  document: "iep" | "lesson",
): Promise<ChallengePage[]> {
  if (!existsSync(filePath)) return [];

  const pdftotextPages = await parsePdfPagesWithPdftotext(filePath, document);
  if (pdftotextPages.length > 0) return pdftotextPages;

  try {
    const parser = new PDFParse({
      data: new Uint8Array(readFileSync(filePath)),
    });
    const parsed = await parser.getText().finally(() => parser.destroy());

    return parsed.pages
      .map((page) => ({
        document,
        pageNumber: page.num,
        text: (page.text ?? "").replace(/\u0000/g, "").trim(),
      }))
      .filter((page) => page.text.length > 0);
  } catch (err) {
    console.warn(
      `[challenge-context] failed to parse ${document} PDF at ${filePath}; using structured fallback context:`,
      (err as Error).message,
    );
    return [];
  }
}

async function parsePdfPagesWithPdftotext(
  filePath: string,
  document: "iep" | "lesson",
): Promise<ChallengePage[]> {
  try {
    const { stdout } = await execFileAsync(
      "pdftotext",
      ["-layout", "-enc", "UTF-8", filePath, "-"],
      { maxBuffer: 20 * 1024 * 1024 },
    );
    return stdout
      .split("\f")
      .map((text, index) => ({
        document,
        pageNumber: index + 1,
        text: text.replace(/\u0000/g, "").trim(),
      }))
      .filter((page) => page.text.length > 0);
  } catch {
    return [];
  }
}

function getPage(
  pages: ChallengePage[],
  document: "iep" | "lesson",
  pageNumber: number,
): string {
  return (
    pages.find((page) => page.document === document && page.pageNumber === pageNumber)
      ?.text ?? ""
  );
}

function snippet(text: string, max = 220): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}...`;
}

export function redactStudentIdentifiers(text: string): string {
  return text
    .replace(/Jasmine\s+Regina\s+Bailey/gi, "Jasmine")
    .replace(/\b35110GST\b/g, "[student id]")
    .replace(/\b09\/22\/2013\b/g, "[date of birth]")
    .replace(/\b47\s+Plumtree\s+Court\b/gi, "[home address]")
    .replace(/\b508[-\s]?\d{3}[-\s]?\d{4}\b/g, "[phone]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]");
}

function citation({
  id,
  sourceType,
  title,
  pageNumber,
  label,
  text,
}: {
  id: string;
  sourceType: "iep" | "lesson";
  title: string;
  pageNumber: number;
  label: string;
  text: string;
}): ChallengeCitation {
  return {
    id,
    sourceType,
    title,
    label,
    pageNumber,
    // Always redact: the IEP is the canonical source of student PII, but
    // the lesson (or any future source) could quote a student or include
    // a teacher email. Cheaper to redact every snippet than to gate on
    // sourceType.
    snippet: snippet(redactStudentIdentifiers(text)),
  };
}

function buildStudentProfile(pages: ChallengePage[]): StudentProfile {
  const profilePage = getPage(pages, "iep", 9);
  const academicsPage = `${getPage(pages, "iep", 10)} ${getPage(pages, "iep", 11)}`;
  const accommodationsPage = getPage(pages, "iep", 18);
  const counselingPage = `${getPage(pages, "iep", 20)} ${getPage(pages, "iep", 21)}`;
  const elaGoalPage = `${getPage(pages, "iep", 24)} ${getPage(pages, "iep", 25)}`;
  const servicesPage = getPage(pages, "iep", 27);

  const citations = [
    citation({
      id: "iep:profile",
      sourceType: "iep",
      title: IEP_TITLE,
      pageNumber: 9,
      label: "IEP profile",
      text: profilePage || "Student is a seventh-grade learner with a health impairment.",
    }),
    citation({
      id: "iep:academics",
      sourceType: "iep",
      title: IEP_TITLE,
      pageNumber: 10,
      label: "IEP academic present levels",
      text:
        academicsPage ||
        "Student needs support with grade-level ELA comprehension, stamina, annotation, rereading, and task initiation.",
    }),
    citation({
      id: "iep:engagement",
      sourceType: "iep",
      title: IEP_TITLE,
      pageNumber: 11,
      label: "IEP engagement pattern",
      text:
        getPage(pages, "iep", 11) ||
        "Academic frustration can lead to avoidance and shutdown during difficult literacy tasks.",
    }),
    citation({
      id: "iep:accommodations",
      sourceType: "iep",
      title: IEP_TITLE,
      pageNumber: 18,
      label: "IEP accommodations and modifications",
      text:
        accommodationsPage ||
        "Accommodations include repeated directions, graphic organizers, checklists, extra time, breaks, check-ins, and small group as needed.",
    }),
    citation({
      id: "iep:self-regulation-goal",
      sourceType: "iep",
      title: IEP_TITLE,
      pageNumber: 20,
      label: "IEP self-regulation goal",
      text:
        counselingPage ||
        "Student is working on using taught calming strategies and returning to classroom tasks.",
    }),
    citation({
      id: "iep:ela-goal",
      sourceType: "iep",
      title: IEP_TITLE,
      pageNumber: 24,
      label: "IEP ELA goal",
      text:
        elaGoalPage ||
        "ELA goal targets literal and inferential comprehension, claims, textual evidence, and analysis.",
    }),
    citation({
      id: "iep:services",
      sourceType: "iep",
      title: IEP_TITLE,
      pageNumber: 27,
      label: "IEP services",
      text:
        servicesPage ||
        "Direct ELA service is delivered in the general education classroom with special education support.",
    }),
  ];

  return {
    displayName: "Jasmine",
    grade: /Grade:\s*Seventh/i.test(profilePage) ? "Seventh grade" : "Grade 7",
    disabilityCategory: /Health Impairment/i.test(profilePage)
      ? "Health Impairment"
      : "Health Impairment",
    strengths: [
      "Attends school regularly and contributes thoughtful comments when calm and focused.",
      "Responds well to specific positive praise, peer talk, and 1:1 check-ins.",
      "Benefits from small-group or individual teacher support.",
    ],
    needs: [
      {
        id: "need:comprehension",
        label: "Grade-level reading comprehension access",
        classroomImplication:
          "The lesson needs explicit vocabulary, annotation focus, and a path from literal understanding to inference before independent writing.",
        citations: ["iep:academics", "iep:ela-goal"],
      },
      {
        id: "need:stamina-initiation",
        label: "Reading stamina and task initiation",
        classroomImplication:
          "Long whole-group and independent tasks should be chunked with check-ins, visible steps, and planned breaks.",
        citations: ["iep:academics", "iep:engagement", "iep:accommodations"],
      },
      {
        id: "need:self-regulation",
        label: "Frustration regulation and re-engagement",
        classroomImplication:
          "The plan should include a low-profile break/re-entry routine so frustration does not become task avoidance.",
        citations: ["iep:engagement", "iep:self-regulation-goal"],
      },
      {
        id: "need:written-response",
        label: "Claim, evidence, and analysis writing",
        classroomImplication:
          "The short response needs an organizer and sentence stems that preserve the RI.7.2 target while reducing executive-load barriers.",
        citations: ["iep:ela-goal", "iep:accommodations"],
      },
    ],
    accommodations: [
      "Repeat directions and give reminders to pause, plan, and proceed.",
      "Provide reference sheets, graphic organizers, and checklists.",
      "Offer extra time, scheduled breaks, and 1:1 check-ins.",
      "Use small group support as needed while maintaining general education access.",
      "Use multimodal inclusion support and small-group pull-outs when appropriate.",
    ],
    goals: [
      "Use taught calming strategies and re-engage with tasks in 4 out of 5 opportunities.",
      "Improve ELA comprehension and writing responses from about 50% accuracy toward 75%.",
      "Annotate for prompt focus, identify literal details, write claims, find textual evidence, and write analysis.",
    ],
    services: [
      "Direct ELA special education support in the general education classroom daily for 55 minutes.",
      "Academic support consultation weekly for ELA and math goals.",
      "Counseling support weekly with monthly consultation.",
    ],
    citations,
  };
}

function buildLessonProfile(pages: ChallengePage[]): LessonProfile {
  const overviewPage = getPage(pages, "lesson", 1);
  const pacingPage = getPage(pages, "lesson", 2);
  const readingPage = `${getPage(pages, "lesson", 3)} ${getPage(pages, "lesson", 4)} ${getPage(pages, "lesson", 5)}`;
  const independentPage = `${getPage(pages, "lesson", 6)} ${getPage(pages, "lesson", 7)}`;
  const discussionPage = getPage(pages, "lesson", 8);

  const citations = [
    citation({
      id: "lesson:overview",
      sourceType: "lesson",
      title: LESSON_TITLE,
      pageNumber: 1,
      label: "Lesson overview",
      text:
        overviewPage ||
        "Lesson focuses on determining and summarizing central idea and details that develop it.",
    }),
    citation({
      id: "lesson:pacing",
      sourceType: "lesson",
      title: LESSON_TITLE,
      pageNumber: 2,
      label: "Lesson pacing and modalities",
      text:
        pacingPage ||
        "The 45-minute lesson includes introduction, during-reading questions, independent practice, and discussion.",
    }),
    citation({
      id: "lesson:during-reading",
      sourceType: "lesson",
      title: LESSON_TITLE,
      pageNumber: 3,
      label: "During-reading questions",
      text:
        readingPage ||
        "Students answer questions about the author's claim, definition of community, examples, and central idea.",
    }),
    citation({
      id: "lesson:independent-practice",
      sourceType: "lesson",
      title: LESSON_TITLE,
      pageNumber: 6,
      label: "Independent practice",
      text:
        independentPage ||
        "Independent practice includes multiple-choice questions and a short response about identity-forming narrative.",
    }),
    citation({
      id: "lesson:discussion",
      sourceType: "lesson",
      title: LESSON_TITLE,
      pageNumber: 8,
      label: "Student-led discussion",
      text:
        discussionPage ||
        "Students discuss courteous behavior, community views, and benefits of multiple communities.",
    }),
  ];

  return {
    title: LESSON_TITLE,
    unit: "Unit 1: Community and Belonging",
    gradeBand: "Grade 7 ELA",
    standard: "RI.7.2",
    skillFocus:
      "Determine and summarize the central idea of an informational text and identify details that develop it.",
    knowledgeFocus:
      "Understand community as a shared identity-forming narrative and consider belonging and rejection.",
    pacing: [
      "Intro slide deck: 5 minutes",
      "During-reading questions: 15 minutes",
      "Independent practice: 20 minutes",
      "Student-led discussion: 5 minutes",
    ],
    vocabulary: ["aspect", "moral", "narrative", "specific", "slighted"],
    demands: [
      {
        id: "demand:central-idea",
        label: "Central idea and supporting details",
        whyItMatters:
          "Students must connect the definition of community to examples and evidence across paragraphs.",
        citations: ["lesson:overview", "lesson:during-reading"],
      },
      {
        id: "demand:academic-vocabulary",
        label: "Academic and text-specific vocabulary",
        whyItMatters:
          "Vocabulary such as narrative, moral, aspect, and slighted directly affects comprehension of the author's argument.",
        citations: ["lesson:overview", "lesson:independent-practice"],
      },
      {
        id: "demand:short-response",
        label: "Short response with textual evidence",
        whyItMatters:
          "The independent prompt requires an explanation of identity-forming narrative using vocabulary and at least two details.",
        citations: ["lesson:independent-practice"],
      },
      {
        id: "demand:discussion",
        label: "Partner discussion using academic language",
        whyItMatters:
          "The final discussion requires social risk-taking, oral processing, and quick transfer from text to personal/community examples.",
        citations: ["lesson:discussion"],
      },
    ],
    citations,
  };
}

export function buildChallengeContextFromPages({
  challengeRoot,
  pages,
}: {
  challengeRoot: string;
  pages: ChallengePage[];
}): ChallengeContext {
  return {
    loadedAt: new Date().toISOString(),
    challengeRoot,
    documentsAvailable: {
      iep: pages.some((page) => page.document === "iep"),
      lesson: pages.some((page) => page.document === "lesson"),
    },
    pages,
    student: buildStudentProfile(pages),
    lesson: buildLessonProfile(pages),
  };
}

export async function loadChallengeContext(): Promise<ChallengeContext> {
  const challengeRoot = findChallengeRoot();
  const iepPath = resolveChallengePdf(challengeRoot, "iep");
  const lessonPath = resolveChallengePdf(challengeRoot, "lesson");
  const [iepPages, lessonPages] = await Promise.all([
    iepPath ? parsePdfPages(iepPath, "iep") : Promise.resolve([]),
    lessonPath ? parsePdfPages(lessonPath, "lesson") : Promise.resolve([]),
  ]);

  return buildChallengeContextFromPages({
    challengeRoot,
    pages: [...iepPages, ...lessonPages],
  });
}

export function summarizeResource(context: ChallengeContext, kind: "iep" | "lesson") {
  if (kind === "iep") {
    return {
      document: "iep",
      student: context.student.displayName,
      grade: context.student.grade,
      disabilityCategory: context.student.disabilityCategory,
      needs: context.student.needs,
      accommodations: context.student.accommodations,
      goals: context.student.goals,
      services: context.student.services,
      citations: context.student.citations,
    };
  }

  return {
    document: "lesson",
    title: context.lesson.title,
    unit: context.lesson.unit,
    standard: context.lesson.standard,
    skillFocus: context.lesson.skillFocus,
    knowledgeFocus: context.lesson.knowledgeFocus,
    pacing: context.lesson.pacing,
    vocabulary: context.lesson.vocabulary,
    demands: context.lesson.demands,
    citations: context.lesson.citations,
  };
}
