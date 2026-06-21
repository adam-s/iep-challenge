import { passageSearchTool } from "@/mastra/tools/passage-search-tool";
import type {
  ChallengeCitation,
  ChallengeContext,
  DifferentiationRunInput,
  InstructionalEvidence,
} from "./schemas";

const FALLBACK_EVIDENCE: InstructionalEvidence[] = [
  {
    query: "reading comprehension explicit instruction annotations",
    relevance:
      "Supports explicit comprehension routines, vocabulary attention, and teacher modeling before independent work.",
    citation: {
      id: "evidence:wwc-reading-4-9",
      sourceType: "evidence",
      title: "Providing Reading Interventions for Students in Grades 4-9",
      label: "WWC reading intervention practice guide",
      url: "https://ies.ed.gov/ncee/WWC/PracticeGuide/29",
      snippet:
        "WWC guide for reading interventions in grades 4-9, including comprehension and vocabulary support.",
    },
  },
  {
    query: "graphic organizers comprehension writing text evidence",
    relevance:
      "Supports using organizers and structured response routines while preserving the grade-level comprehension target.",
    citation: {
      id: "evidence:cast-udl",
      sourceType: "evidence",
      title: "CAST UDL Guidelines",
      label: "UDL guidelines",
      url: "https://udlguidelines.cast.org/",
      snippet:
        "UDL framework for providing multiple means of engagement, representation, and action/expression.",
    },
  },
  {
    query: "self regulation behavior support positive praise check ins",
    relevance:
      "Supports predictable, positive, teacher-delivered behavior supports that reduce avoidance and promote re-engagement.",
    citation: {
      id: "evidence:wwc-behavior-k5",
      sourceType: "evidence",
      title: "Teacher-Delivered Behavioral Interventions in Grades K-5",
      label: "WWC teacher-delivered behavioral interventions",
      url: "https://ies.ed.gov/ncee/WWC/PracticeGuide/31",
      snippet:
        "WWC guide on classroom behavior supports such as explicit expectations, praise, choice, and self-monitoring.",
    },
  },
  {
    query: "progress monitoring data based individualization intervention",
    relevance:
      "Supports collecting frequent performance data and adjusting intensity through a team process.",
    citation: {
      id: "evidence:ncii-dbi",
      sourceType: "evidence",
      title: "Data-Based Individualization",
      label: "NCII data-based individualization",
      url: "https://intensiveintervention.org/data-based-individualization",
      snippet:
        "NCII framework for using progress data to intensify and individualize academic or behavioral intervention.",
    },
  },
];

type PassageSearchOutput = {
  results?: Array<{
    sourceId: string;
    sourceTitle: string;
    sourceUrl: string;
    pageNumber: number | null;
    citationLabel: string;
    snippet: string;
  }>;
};

function evidenceCitationFromPassage(
  result: NonNullable<PassageSearchOutput["results"]>[number],
  rank: number,
): ChallengeCitation {
  // Include rank in the id so two passages from the same source/page
  // don't collide and silently drop one in the de-dupe Map.
  return {
    id: `evidence:${result.sourceId}:${result.pageNumber ?? "source"}:${rank}`,
    sourceType: "evidence",
    title: result.sourceTitle,
    label: result.citationLabel,
    url: result.sourceUrl,
    pageNumber: result.pageNumber,
    snippet: result.snippet,
  };
}

export async function retrieveInstructionalEvidence({
  context,
  input,
}: {
  context: ChallengeContext;
  input: DifferentiationRunInput;
}): Promise<InstructionalEvidence[]> {
  const queries = [
    "reading comprehension explicit vocabulary annotation",
    "graphic organizers writing text evidence comprehension",
    "self regulation positive behavior supports praise check-ins",
    "progress monitoring data based individualization",
  ];

  const evidence: InstructionalEvidence[] = [];

  for (const query of queries) {
    if (!passageSearchTool.execute) continue;

    const output = (await passageSearchTool.execute({
      query,
      jurisdiction: input.jurisdiction,
      audience: input.audience,
      limit: 2,
    }, {} as never)) as PassageSearchOutput;

    const results = output.results ?? [];
    results.forEach((result, rank) => {
      evidence.push({
        query,
        relevance: `Retrieved to support the lesson demand and student need intersection for ${context.lesson.standard}.`,
        citation: evidenceCitationFromPassage(result, rank),
      });
    });
  }

  const byId = new Map<string, InstructionalEvidence>();
  for (const item of [...evidence, ...FALLBACK_EVIDENCE]) {
    byId.set(item.citation.id, item);
  }

  return Array.from(byId.values()).slice(0, 8);
}

export function fallbackInstructionalEvidence(): InstructionalEvidence[] {
  return FALLBACK_EVIDENCE;
}
