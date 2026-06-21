import { createTool } from "@mastra/core/tools";
import { embed } from "ai";
import { openai } from "@ai-sdk/openai";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { audienceSchema, jurisdictionSchema } from "@/data/source-types";
import { getDb } from "@/db/client";
import { EMBEDDING_MODEL } from "@/lib/embedding";

type Row = {
  chunk_id: string;
  source_id: string;
  source_title: string;
  source_url: string;
  page_number: number | null;
  citation_label: string;
  snippet: string;
  vec_score: number | null;
  fts_score: number | null;
};

function trimSnippet(text: string, query: string, max = 600): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const lower = t.toLowerCase();
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3);
  let best = -1;
  for (const term of terms) {
    const idx = lower.indexOf(term);
    if (idx >= 0) {
      best = idx;
      break;
    }
  }
  if (best < 0) return `${t.slice(0, max - 1)}…`;
  const start = Math.max(0, best - Math.floor(max / 3));
  const end = Math.min(t.length, start + max);
  return `${start > 0 ? "…" : ""}${t.slice(start, end)}${end < t.length ? "…" : ""}`;
}

export function buildSourceIdWarning({
  requestedIds,
  droppedIds,
  validIds,
}: {
  requestedIds: string[] | null;
  droppedIds: string[];
  validIds: string[] | null;
}): string | undefined {
  if (droppedIds.length === 0) return undefined;

  const searchedAllAfterDropping =
    requestedIds !== null && droppedIds.length > 0 && validIds === null;
  return `Ignored ${droppedIds.length} unknown sourceId(s): ${droppedIds.join(", ")}. ${
    searchedAllAfterDropping
      ? "Searched all sources instead."
      : "Searched only the remaining valid sourceIds."
  } Only pass sourceIds returned by search-iep-sources.`;
}

export const passageSearchTool = createTool({
  id: "search-iep-passages",
  description:
    "Hybrid (vector + keyword) search over ingested IEP / special-education source passages. Returns short snippets with page citations from public-domain practice guides (WWC) and other ingested sources. Use this whenever the user wants quoted text, evidence, or specifics from a guide. Prefer this over search-iep-sources when the user asks HOW to do something or WHAT a guide says.",
  inputSchema: z.object({
    query: z
      .string()
      .min(1)
      .describe("The user's substantive question or quoted phrase."),
    jurisdiction: jurisdictionSchema
      .or(z.literal("ALL"))
      .default("ALL")
      .describe(
        "Filter by source jurisdiction; federal sources are always included.",
      ),
    audience: audienceSchema
      .or(z.literal("all"))
      .default("all")
      .describe("Filter by source audience tag."),
    sourceIds: z
      .array(z.string())
      .max(20)
      .nullish()
      .describe(
        "Optional allowlist of source ids to restrict the search to. ONLY pass ids that were returned by a prior search-iep-sources call. NEVER invent ids. Omit this field to search all sources (recommended default).",
      ),
    limit: z.number().int().min(1).max(12).default(6),
  }),
  execute: async ({ query, jurisdiction, audience, sourceIds, limit }) => {
    const jur = jurisdiction ?? "ALL";
    const aud = audience ?? "all";
    const lim = limit ?? 6;
    const ids = sourceIds && sourceIds.length > 0 ? sourceIds : null;
    if (!process.env.DATABASE_URL || !process.env.OPENAI_API_KEY) {
      return {
        query,
        results: [],
        error:
          "passage search disabled: DATABASE_URL and OPENAI_API_KEY are required",
      };
    }
    try {
      const db = getDb();

      // Validate sourceIds — agents sometimes invent ids. Drop unknown ones
      // and silently fall back to no filter rather than returning 0 results.
      let validIds: string[] | null = null;
      let droppedIds: string[] = [];
      if (ids && ids.length > 0) {
        const found = await db.execute<{ id: string }>(sql`
          SELECT id FROM sources WHERE id IN (${sql.join(
            ids.map((id) => sql`${id}`),
            sql`, `,
          )})
        `);
        const foundList =
          (found as unknown as { rows: { id: string }[] }).rows ??
          (found as unknown as { id: string }[]);
        const foundSet = new Set(foundList.map((r) => r.id));
        validIds = ids.filter((id) => foundSet.has(id));
        droppedIds = ids.filter((id) => !foundSet.has(id));
        if (validIds.length === 0) validIds = null;
      }

      const { embedding } = await embed({
        model: openai.embedding(EMBEDDING_MODEL),
        value: query,
      });
      const vec = `[${embedding.join(",")}]`;

      const jurisdictionFilter =
        jur === "ALL"
          ? sql`TRUE`
          : sql`(s.jurisdiction = 'US'::jurisdiction OR s.jurisdiction = ${jur}::jurisdiction)`;
      const audienceFilter =
        aud === "all"
          ? sql`TRUE`
          : sql`(${aud}::text = ANY(s.audiences))`;
      const idFilter =
        validIds && validIds.length > 0
          ? sql`s.id IN (${sql.join(
              validIds.map((id) => sql`${id}`),
              sql`, `,
            )})`
          : sql`TRUE`;

      // Hybrid retrieval via reciprocal rank fusion (k=60). We pull a generous
      // candidate pool from each side then re-rank.
      const k = 60;
      const pool = Math.max(lim * 8, 40);

      const rows = await db.execute<Row>(sql`
        WITH vec AS (
          SELECT c.id AS chunk_id,
                 row_number() OVER (ORDER BY c.embedding <=> ${vec}::vector) AS rank,
                 1 - (c.embedding <=> ${vec}::vector) AS score
          FROM chunks c
          JOIN sources s ON s.id = c.source_id
          WHERE c.embedding IS NOT NULL
            AND ${jurisdictionFilter}
            AND ${audienceFilter}
            AND ${idFilter}
          ORDER BY c.embedding <=> ${vec}::vector
          LIMIT ${pool}
        ),
        fts AS (
          SELECT c.id AS chunk_id,
                 row_number() OVER (
                   ORDER BY ts_rank(to_tsvector('english', c.text), plainto_tsquery('english', ${query})) DESC
                 ) AS rank,
                 ts_rank(to_tsvector('english', c.text), plainto_tsquery('english', ${query})) AS score
          FROM chunks c
          JOIN sources s ON s.id = c.source_id
          WHERE to_tsvector('english', c.text) @@ plainto_tsquery('english', ${query})
            AND ${jurisdictionFilter}
            AND ${audienceFilter}
            AND ${idFilter}
          ORDER BY score DESC
          LIMIT ${pool}
        ),
        fused AS (
          SELECT chunk_id,
                 SUM(1.0 / (${k} + rank)) AS rrf_score,
                 MAX(vec_score) AS vec_score,
                 MAX(fts_score) AS fts_score
          FROM (
            SELECT chunk_id, rank, score AS vec_score, NULL::real AS fts_score FROM vec
            UNION ALL
            SELECT chunk_id, rank, NULL::real AS vec_score, score AS fts_score FROM fts
          ) ranked
          GROUP BY chunk_id
        )
        SELECT c.id AS chunk_id,
               c.source_id,
               s.title AS source_title,
               s.url AS source_url,
               dp.page_number,
               c.citation_label,
               c.text AS snippet,
               f.vec_score,
               f.fts_score
        FROM fused f
        JOIN chunks c ON c.id = f.chunk_id
        JOIN sources s ON s.id = c.source_id
        LEFT JOIN document_pages dp ON dp.id = c.page_id
        ORDER BY f.rrf_score DESC
        LIMIT ${lim};
      `);

      const list =
        (rows as unknown as { rows: Row[] }).rows ??
        (rows as unknown as Row[]);
      const results = list.map((r) => ({
        sourceId: r.source_id,
        sourceTitle: r.source_title,
        sourceUrl: r.source_url,
        pageNumber: r.page_number,
        citationLabel: r.citation_label,
        snippet: trimSnippet(r.snippet, query),
        vecScore: r.vec_score,
        ftsScore: r.fts_score,
      }));

      const warning = buildSourceIdWarning({
        requestedIds: ids,
        droppedIds,
        validIds,
      });

      return {
        query,
        jurisdiction: jur,
        audience: aud,
        count: results.length,
        results,
        ...(warning ? { warning } : {}),
      };
    } catch (err) {
      const message = (err as Error)?.message ?? String(err);
      console.error("[search-iep-passages] failed:", err);
      return {
        query,
        jurisdiction: jur,
        audience: aud,
        count: 0,
        results: [],
        error: `passage search failed: ${message}`,
      };
    }
  },
  toModelOutput: (output) => {
    const out = output as {
      query?: string;
      count?: number;
      error?: string;
      warning?: string;
      results?: Array<{
        sourceTitle: string;
        sourceUrl: string;
        pageNumber: number | null;
        citationLabel: string;
        snippet: string;
      }>;
    };
    if (out?.error) {
      return { type: "text" as const, value: `passage-search error: ${out.error}` };
    }
    const list = out?.results ?? [];
    const warn = out?.warning ? `\n\nNOTE: ${out.warning}` : "";
    if (list.length === 0) {
      return {
        type: "text" as const,
        value: `passage-search: 0 results for "${out?.query ?? ""}".${warn}`,
      };
    }
    const lines = list.map((r, i) => {
      const page = r.pageNumber != null ? `, p. ${r.pageNumber}` : "";
      return `[${i + 1}] ${r.sourceTitle}${page} — ${r.sourceUrl}\n${r.snippet}`;
    });
    return {
      type: "text" as const,
      value: `passage-search: ${list.length} results for "${out?.query ?? ""}"\n\n${lines.join("\n\n")}${warn}`,
    };
  },
});
