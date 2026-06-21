import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { searchSourceRegistry } from "@/data/source-registry";
import { audienceSchema, jurisdictionSchema } from "@/data/source-types";

export const searchSourcesTool = createTool({
  id: "search-iep-sources",
  description:
    "Search the curated IEP, special education, state guidance, and evidence-source registry. Returns source-level metadata (title, URL, publisher, jurisdiction, audiences, summary). Use this when the user wants a LIST of sources / links on a topic, or when you need to discover source ids before doing a targeted passage search. For substantive 'what does this guide say' questions, prefer search-iep-passages instead.",
  inputSchema: z.object({
    query: z.string().min(1).describe("The user's source or policy question."),
    jurisdiction: jurisdictionSchema
      .or(z.literal("ALL"))
      .default("ALL")
      .describe("Filter to a state plus federal sources, or ALL."),
    audience: audienceSchema
      .or(z.literal("all"))
      .default("all")
      .describe("Filter sources by the user's role."),
    limit: z.number().int().min(1).max(12).default(8),
  }),
  execute: async ({ query, jurisdiction, audience, limit }) => {
    const results = searchSourceRegistry(
      query,
      {
        jurisdiction,
        audience,
      },
      limit,
    );

    return {
      query,
      jurisdiction,
      audience,
      count: results.length,
      results: results.map((source) => ({
        id: source.id,
        title: source.title,
        url: source.url,
        publisher: source.publisher,
        jurisdiction: source.jurisdiction,
        authorityLevel: source.authorityLevel,
        sourceType: source.sourceType,
        rightsStatus: source.rightsStatus,
        audiences: source.audiences,
        topics: source.topics,
        summary: source.summary,
        score: source.score,
      })),
    };
  },
  toModelOutput: (output) => {
    const out = output as {
      query?: string;
      results?: Array<{
        id: string;
        title: string;
        url: string;
        publisher: string;
        jurisdiction: string;
        sourceType: string;
        authorityLevel: string;
        summary?: string;
      }>;
    };
    const list = out?.results ?? [];
    if (list.length === 0) {
      return {
        type: "text" as const,
        value: `search-iep-sources: 0 results for "${out?.query ?? ""}".`,
      };
    }
    const lines = list.map((r, i) => {
      const meta = `${r.publisher} \u00b7 ${r.jurisdiction} \u00b7 ${r.sourceType}/${r.authorityLevel}`;
      const summary = r.summary ? `\n   ${r.summary.slice(0, 220)}` : "";
      return `[${i + 1}] id=${r.id}\n   ${r.title}\n   ${meta}\n   ${r.url}${summary}`;
    });
    return {
      type: "text" as const,
      value: `search-iep-sources: ${list.length} results for "${out?.query ?? ""}"\n\n${lines.join("\n\n")}`,
    };
  },
});
