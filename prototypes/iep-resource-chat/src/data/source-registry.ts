import seedSources from "./source-registry/seed-sources.json";
import wwcSources from "./source-registry/wwc-catalog.json";
import {
  audienceSchema,
  jurisdictionSchema,
  sourceSchema,
  type Audience,
  type Jurisdiction,
  type Source,
} from "./source-types";

// Merge curated seed entries with the machine-generated WWC catalog. Manual
// entries win on id collisions so curated metadata is never silently overwritten.
const byId = new Map<string, Source>();
for (const raw of [...wwcSources, ...seedSources]) {
  const parsed = sourceSchema.parse(raw);
  byId.set(parsed.id, parsed);
}
export const sources: Source[] = Array.from(byId.values());

export const jurisdictions = jurisdictionSchema.options;
export const audiences = audienceSchema.options;

export type SourceSearchFilters = {
  jurisdiction?: Jurisdiction | "ALL";
  audience?: Audience | "all";
  authorityLevels?: string[];
};

const normalize = (value: string) => value.toLowerCase();

const tokenize = (query: string) =>
  normalize(query)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2);

const sourceText = (source: Source) =>
  [
    source.title,
    source.publisher,
    source.jurisdiction,
    source.authorityLevel,
    source.sourceType,
    source.summary,
    source.url,
    source.topics.join(" "),
  ].join(" ");

export function searchSourceRegistry(
  query: string,
  filters: SourceSearchFilters = {},
  limit = 8,
) {
  const terms = tokenize(query);
  const targetJurisdiction = filters.jurisdiction ?? "ALL";
  const targetAudience = filters.audience ?? "all";

  return sources
    .filter((source) => {
      const jurisdictionMatches =
        targetJurisdiction === "ALL" ||
        source.jurisdiction === "US" ||
        source.jurisdiction === targetJurisdiction;

      const audienceMatches =
        targetAudience === "all" || source.audiences.includes(targetAudience);

      const authorityMatches =
        !filters.authorityLevels?.length ||
        filters.authorityLevels.includes(source.authorityLevel);

      return jurisdictionMatches && audienceMatches && authorityMatches;
    })
    .map((source) => {
      const haystack = normalize(sourceText(source));
      const termScore = terms.reduce((score, term) => {
        if (normalize(source.title).includes(term)) return score + 6;
        if (source.topics.some((topic) => normalize(topic).includes(term))) {
          return score + 4;
        }
        if (haystack.includes(term)) return score + 1;
        return score;
      }, 0);

      const jurisdictionScore =
        targetJurisdiction !== "ALL" && source.jurisdiction === targetJurisdiction
          ? 4
          : source.jurisdiction === "US"
            ? 1
            : 0;

      const priorityScore = 6 - source.ingestPriority;

      return {
        source,
        score: termScore + jurisdictionScore + priorityScore,
      };
    })
    .filter(({ score }) => score > 0 || terms.length === 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ source, score }) => ({ ...source, score }));
}
