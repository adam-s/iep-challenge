// Curated source catalog for the assistant surface. Every entry links
// to a verifiable federal or state authority. Answers in the assistant
// page are presented as **the most relevant entries from this catalog**
// — no LLM is wired up; nothing here is generated.
//
// To extend: add a row below with real URLs and a clear topic list.
// Never add an entry that cites a claim not on the linked page; the
// assistant surface lets a teacher click through, so a misattribution
// is verifiable and embarrassing fast.

export type ResourceAudience =
  | "teacher"
  | "case_manager"
  | "administrator"
  | "parent";

export type ResourceJurisdiction = "US" | "TX";

export type ResourceAuthorityLevel =
  | "federal-statute"
  | "federal-regulation"
  | "federal-guidance"
  | "state-statute"
  | "state-regulation"
  | "evidence-guide";

export interface ResourceSource {
  id: string;
  title: string;
  url: string;
  publisher: string;
  jurisdiction: ResourceJurisdiction;
  authorityLevel: ResourceAuthorityLevel;
  audiences: ResourceAudience[];
  topics: string[];
  summary: string;
  citation: string;
}

export const RESOURCE_CATALOG: ResourceSource[] = [
  {
    id: "idea-300-320",
    title: "34 CFR §300.320 — Definition of individualized education program",
    url: "https://sites.ed.gov/idea/regs/b/d/300.320",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["teacher", "case_manager", "administrator", "parent"],
    topics: [
      "iep contents",
      "plaafp",
      "annual goals",
      "progress reporting",
      "accommodations",
      "services",
      "transition",
    ],
    summary:
      "What every IEP must contain: present levels, measurable annual goals, services, supplementary aids, accommodations, progress reporting, and (for older students) postsecondary goals + transition services.",
    citation: "34 CFR §300.320",
  },
  {
    id: "idea-300-321",
    title: "34 CFR §300.321 — IEP Team",
    url: "https://sites.ed.gov/idea/regs/b/d/300.321",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["teacher", "case_manager", "administrator", "parent"],
    topics: ["iep team", "ard", "participants", "excusal", "parent participation"],
    summary:
      "Required IEP team membership (parent, regular-ed teacher, special-ed teacher, LEA rep, individual able to interpret evaluation, transition specialists when applicable), excusal rules, and parent-participation requirements.",
    citation: "34 CFR §300.321",
  },
  {
    id: "idea-300-323",
    title: "34 CFR §300.323 — When IEPs must be in effect",
    url: "https://sites.ed.gov/idea/regs/b/d/300.323",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["teacher", "case_manager", "administrator"],
    topics: ["iep in effect", "transfer", "inter-lea", "interim placement"],
    summary:
      "When an IEP must be in effect, including the in-state and out-of-state transfer obligations (comparable services + 30-calendar-day receiving ARD).",
    citation: "34 CFR §300.323(e)–(g)",
  },
  {
    id: "idea-300-114",
    title: "34 CFR §300.114 — LRE requirements",
    url: "https://sites.ed.gov/idea/regs/b/b/300.114",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["teacher", "case_manager", "administrator", "parent"],
    topics: [
      "least restrictive environment",
      "lre",
      "inclusion",
      "supplementary aids and services",
      "placement",
    ],
    summary:
      "The default expectation that children with disabilities are educated alongside nondisabled peers to the maximum extent appropriate, with removal from the regular environment only when the nature/severity of the disability requires it.",
    citation: "34 CFR §300.114",
  },
  {
    id: "idea-300-503",
    title: "34 CFR §300.503 — Prior written notice",
    url: "https://sites.ed.gov/idea/regs/b/e/300.503",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["case_manager", "administrator", "parent"],
    topics: ["pwn", "prior written notice", "consent", "procedural safeguards"],
    summary:
      "PWN content + timing: what an LEA must put in writing to parents before proposing or refusing to initiate/change a child's identification, evaluation, placement, or FAPE.",
    citation: "34 CFR §300.503",
  },
  {
    id: "idea-300-530",
    title: "34 CFR §300.530 — Authority of school personnel (discipline)",
    url: "https://sites.ed.gov/idea/regs/b/e/300.530",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["case_manager", "administrator", "teacher"],
    topics: [
      "discipline",
      "manifestation determination",
      "iaes",
      "removal",
      "10-day rule",
      "special circumstances",
    ],
    summary:
      "Discipline framework: short-term removals, the ten-school-day pattern that triggers a manifestation determination, IAES rules, and the §300.530(g) special circumstances (weapons / drugs / serious bodily injury).",
    citation: "34 CFR §300.530",
  },
  {
    id: "idea-300-519",
    title: "34 CFR §300.519 — Surrogate parents",
    url: "https://sites.ed.gov/idea/regs/b/e/300.519",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["administrator", "case_manager"],
    topics: ["surrogate parent", "ward of state", "unaccompanied homeless youth"],
    summary:
      "When and how an LEA appoints a surrogate parent (no parent identifiable, no parent locatable, ward of the state, unaccompanied homeless youth) and the surrogate's rights.",
    citation: "34 CFR §300.519",
  },
  {
    id: "idea-300-305",
    title: "34 CFR §300.305 — Additional requirements for evaluations and reevaluations",
    url: "https://sites.ed.gov/idea/regs/b/d/300.305",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["case_manager", "administrator", "teacher"],
    topics: ["evaluation", "reevaluation", "reed", "review of existing data"],
    summary:
      "Review of existing evaluation data (REED) requirements and how additional evaluation needs are determined.",
    citation: "34 CFR §300.305",
  },
  {
    id: "idea-300-320-b",
    title: "34 CFR §300.320(b) — Transition services",
    url: "https://sites.ed.gov/idea/regs/b/d/300.320",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["case_manager", "teacher", "parent"],
    topics: [
      "transition",
      "postsecondary",
      "age 16",
      "education and training",
      "employment",
      "independent living",
    ],
    summary:
      "The first IEP in effect when the child turns 16 must include measurable postsecondary goals in training, education, employment, and (where appropriate) independent living, plus the transition services needed to reach them.",
    citation: "34 CFR §300.320(b)",
  },
  {
    id: "idea-300-520",
    title: "34 CFR §300.520 — Transfer of parental rights at age of majority",
    url: "https://sites.ed.gov/idea/regs/b/e/300.520",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["case_manager", "parent", "administrator"],
    topics: ["age of majority", "transfer of rights", "notice"],
    summary:
      "At age of majority, the public agency must notify both the parent and the student that rights under Part B transfer to the student; the rule applies at least one year before that age.",
    citation: "34 CFR §300.520",
  },
  {
    id: "tx-19-tac-89-1055",
    title: "19 TAC §89.1055 — Content of the IEP (Texas)",
    url: "https://tea.texas.gov/about-tea/laws-and-rules/commissioner-rules-tac/coc-currently-in-effect",
    publisher: "Texas Education Agency",
    jurisdiction: "TX",
    authorityLevel: "state-regulation",
    audiences: ["case_manager", "administrator", "teacher"],
    topics: [
      "autism supplement",
      "vi supplement",
      "transition consideration",
      "texas ten issues",
    ],
    summary:
      "Texas IEP content rules, including the autism supplement (11-strategy consideration with rationale when not included) and the ten-issue transition consideration framework.",
    citation: "19 TAC §89.1055",
  },
  {
    id: "tx-tec-30-002",
    title: "TEC §30.002 — Education for children with visual impairments",
    url: "https://statutes.capitol.texas.gov/Docs/ED/htm/ED.30.htm",
    publisher: "Texas Legislature Online",
    jurisdiction: "TX",
    authorityLevel: "state-statute",
    audiences: ["case_manager", "teacher", "parent"],
    topics: ["visual impairment", "vi", "braille", "literacy media", "ecc"],
    summary:
      "Texas statute requiring braille instruction for students with visual impairments unless the ARD documents otherwise after a literacy-media evaluation; anchors the VI supplement and the nine ECC areas.",
    citation: "TEC §30.002(f)",
  },
  {
    id: "ferpa-99-31",
    title: "34 CFR §99.31 — Conditions under which records may be disclosed without consent",
    url: "https://www.ecfr.gov/current/title-34/subtitle-A/part-99/subpart-D/section-99.31",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["administrator", "case_manager", "parent"],
    topics: ["ferpa", "disclosure", "consent", "school officials", "audit log"],
    summary:
      "FERPA's exceptions to the prior-consent rule, including the school-officials exception that drives staff-side disclosure logging.",
    citation: "34 CFR §99.31",
  },
  {
    id: "wwc-formative-feedback",
    title: "WWC Practice Guide — Providing formative feedback that supports learning",
    url: "https://ies.ed.gov/ncee/wwc/PracticeGuide/19",
    publisher: "What Works Clearinghouse, Institute of Education Sciences",
    jurisdiction: "US",
    authorityLevel: "evidence-guide",
    audiences: ["teacher", "case_manager"],
    topics: [
      "formative feedback",
      "instruction",
      "evidence-based",
      "progress monitoring",
      "differentiation",
    ],
    summary:
      "Evidence-based recommendations on giving learners feedback that's specific, timely, and actionable — useful when calibrating accommodations against measurable progress.",
    citation: "WWC Practice Guide (formative feedback)",
  },
  {
    id: "idea-300-34",
    title: "34 CFR §300.34 — Related services",
    url: "https://sites.ed.gov/idea/regs/b/a/300.34",
    publisher: "U.S. Department of Education",
    jurisdiction: "US",
    authorityLevel: "federal-regulation",
    audiences: ["teacher", "case_manager", "parent"],
    topics: [
      "related services",
      "speech",
      "occupational therapy",
      "physical therapy",
      "counseling",
      "transportation",
    ],
    summary:
      "What counts as a related service: speech, OT, PT, counseling, transportation, and other developmental, corrective, or supportive services required to help the child benefit from special education.",
    citation: "34 CFR §300.34",
  },
];

// Topic match — substring + word-boundary aware. Returns each
// resource's hit-count so the page can rank deterministically. We do
// not score, weight, or generate anything beyond keyword overlap.
export interface RankedResource {
  source: ResourceSource;
  hits: number;
  matchedTopics: string[];
}

export interface ResourceQuery {
  q: string;
  audience?: ResourceAudience;
  jurisdiction?: ResourceJurisdiction | "ALL";
}

const TOKEN_SPLIT = /[\s,/.()§\-]+/;

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .split(TOKEN_SPLIT)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

export function rankResources(
  query: ResourceQuery,
  catalog: ResourceSource[] = RESOURCE_CATALOG,
): RankedResource[] {
  const tokens = tokenize(query.q);
  if (tokens.length === 0) return [];
  const audienceFilter = query.audience;
  const jurisdictionFilter = query.jurisdiction ?? "ALL";

  const ranked: RankedResource[] = [];
  for (const source of catalog) {
    if (audienceFilter && !source.audiences.includes(audienceFilter)) {
      continue;
    }
    if (
      jurisdictionFilter !== "ALL" &&
      source.jurisdiction !== jurisdictionFilter
    ) {
      continue;
    }
    const matchedTopics = new Set<string>();
    let hits = 0;
    for (const topic of source.topics) {
      const topicTokens = tokenize(topic);
      for (const t of tokens) {
        if (topicTokens.some((tt) => tt.includes(t) || t.includes(tt))) {
          matchedTopics.add(topic);
          hits += 1;
        }
      }
    }
    // Title and summary substring fallback so a query like "iep team"
    // pulls §300.321 even when "iep team" isn't a literal topic split.
    const haystack = `${source.title} ${source.summary}`.toLowerCase();
    for (const t of tokens) {
      if (haystack.includes(t)) hits += 1;
    }
    if (hits > 0) {
      ranked.push({
        source,
        hits,
        matchedTopics: Array.from(matchedTopics),
      });
    }
  }
  ranked.sort((a, b) => {
    if (b.hits !== a.hits) return b.hits - a.hits;
    return a.source.id.localeCompare(b.source.id);
  });
  return ranked;
}
