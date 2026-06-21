/**
 * WWC Practice Guide ingestion: PDF → page-aware text → chunks → embeddings.
 *
 * Idempotent: re-runs skip sources whose `checksum` matches the downloaded
 * PDF. Use `--source-id=<id>` to ingest a single source, or `--limit=N` to
 * cap the run. Use `--force` to re-ingest even when checksum matches.
 *
 * Usage:
 *   npm run wwc:ingest                          # all WWC sources missing or stale
 *   npm run wwc:ingest -- --source-id=wwc-29-providing-reading-...
 *   npm run wwc:ingest -- --limit=2 --force
 */
import { createHash } from "node:crypto";
import { sql, eq } from "drizzle-orm";
import pLimit from "p-limit";
import { embedMany } from "ai";
import { openai } from "@ai-sdk/openai";
import { MDocument } from "@mastra/rag";
import { PDFParse } from "pdf-parse";
import { getDb } from "@/db/client";
import {
  chunksTable,
  documentPagesTable,
  sourcesTable,
} from "@/db/schema";
import { sources as registry } from "@/data/source-registry";
import type { Source } from "@/data/source-types";
import { EMBEDDING_MODEL } from "@/lib/embedding";
import {
  isFullTextIngestEligible,
  shouldSkipIngest,
} from "./ingest-wwc-decisions";

type ParsedArgs = {
  sourceId?: string;
  limit?: number;
  force: boolean;
};
type IngestDb = ReturnType<typeof getDb>;

function parseArgs(argv: string[]): ParsedArgs {
  const out: ParsedArgs = { force: false };
  for (const a of argv.slice(2)) {
    if (!a.startsWith("--")) continue;
    const [k, v] = a.replace(/^--/, "").split("=");
    if (k === "source-id") out.sourceId = v;
    else if (k === "limit") out.limit = Number(v);
    else if (k === "force") out.force = v !== "false";
  }
  return out;
}

const args = parseArgs(process.argv);
const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 100;
const EMBED_BATCH = 64;
const PAGE_CONCURRENCY = 4;

function tokenEstimate(text: string): number {
  // Rough: 1 token ~ 4 chars for English prose.
  return Math.ceil(text.length / 4);
}

function pickSources(): Source[] {
  let candidates = registry.filter(isFullTextIngestEligible);
  if (args.sourceId) {
    candidates = candidates.filter((s) => s.id === args.sourceId);
  }
  if (typeof args.limit === "number" && Number.isFinite(args.limit)) {
    candidates = candidates.slice(0, args.limit);
  }
  return candidates;
}

async function downloadPdf(url: string): Promise<{ buf: Buffer; sha: string }> {
  const res = await fetch(url, {
    headers: { "user-agent": "iep-resource-chat/0.1 (+ingest)" },
  });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const sha = createHash("sha256").update(buf).digest("hex");
  return { buf, sha };
}

async function getExistingIngestState(db: IngestDb, sourceId: string) {
  const existing = await db
    .select({ checksum: sourcesTable.checksum })
    .from(sourcesTable)
    .where(eq(sourcesTable.id, sourceId));
  const hasChunks = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(chunksTable)
    .where(eq(chunksTable.sourceId, sourceId));

  return {
    checksum: existing[0]?.checksum ?? null,
    chunkCount: hasChunks[0]?.count ?? 0,
  };
}

async function upsertSourceRow(
  db: IngestDb,
  source: Source,
  checksum: string | null,
): Promise<void> {
  const url = source.fullTextPdfUrl!;
  const now = new Date();

  await db
    .insert(sourcesTable)
    .values({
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
      dateHint: source.dateHint ?? null,
      ingestPriority: source.ingestPriority,
      retrievedAt: now,
      checksum,
      metadata: {
        fullTextPdfUrl: url,
        wwcGuideId: source.wwcGuideId ?? null,
      },
    })
    .onConflictDoUpdate({
      target: sourcesTable.id,
      set: {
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
        dateHint: source.dateHint ?? null,
        ingestPriority: source.ingestPriority,
        retrievedAt: now,
        checksum,
        metadata: {
          fullTextPdfUrl: url,
          wwcGuideId: source.wwcGuideId ?? null,
        },
        updatedAt: now,
      },
    });
}

async function markSourceIngested(
  db: IngestDb,
  sourceId: string,
  checksum: string,
): Promise<void> {
  await db
    .update(sourcesTable)
    .set({
      retrievedAt: new Date(),
      checksum,
      updatedAt: new Date(),
    })
    .where(eq(sourcesTable.id, sourceId));
}

async function ingestOne(
  db: IngestDb,
  source: Source,
): Promise<{ pages: number; chunks: number; skipped: boolean }> {
  const url = source.fullTextPdfUrl!;
  process.stdout.write(`  ${source.id}\n    download ... `);
  const { buf, sha } = await downloadPdf(url);
  console.log(`${(buf.length / 1024).toFixed(0)} KB sha=${sha.slice(0, 8)}`);

  const existingState = await getExistingIngestState(db, source.id);

  // Skip re-chunking if checksum matches and not forced.
  if (
    shouldSkipIngest({
      force: args.force,
      existingChecksum: existingState.checksum,
      newChecksum: sha,
      chunkCount: existingState.chunkCount,
    })
  ) {
    await upsertSourceRow(db, source, sha);
    console.log(`    skip (checksum matches, ${existingState.chunkCount} chunks)`);
    return { pages: 0, chunks: 0, skipped: true };
  }

  // Upsert source metadata first so document_pages FK is valid. Keep the old
  // checksum until chunks are fully replaced; this prevents a failed partial
  // re-ingest from being treated as complete on the next run.
  await upsertSourceRow(db, source, existingState.checksum);

  // Wipe existing pages/chunks for this source so we don't double-insert.
  await db.delete(chunksTable).where(eq(chunksTable.sourceId, source.id));
  await db
    .delete(documentPagesTable)
    .where(eq(documentPagesTable.sourceId, source.id));

  // Parse PDF page-by-page.
  process.stdout.write("    parse pdf ... ");
  const parser = new PDFParse({ data: new Uint8Array(buf) });
  const text = await parser.getText().finally(() => parser.destroy());
  console.log(`${text.total} pages`);

  // Insert pages and collect (pageId, pageNumber, text).
  const pageRows: { id: string; pageNumber: number; text: string }[] = [];
  for (const p of text.pages) {
    const cleaned = (p.text || "").replace(/\u0000/g, "").trim();
    if (!cleaned) continue;
    const inserted = await db
      .insert(documentPagesTable)
      .values({
        sourceId: source.id,
        pageNumber: p.num,
        heading: null,
        text: cleaned,
        citationLabel: `p. ${p.num}`,
        metadata: {},
      })
      .returning({ id: documentPagesTable.id });
    pageRows.push({
      id: inserted[0].id,
      pageNumber: p.num,
      text: cleaned,
    });
  }

  // Chunk each page with @mastra/rag.
  process.stdout.write("    chunk ... ");
  const allChunks: {
    pageId: string;
    pageNumber: number;
    chunkIndex: number;
    text: string;
  }[] = [];
  const limit = pLimit(PAGE_CONCURRENCY);
  await Promise.all(
    pageRows.map((page) =>
      limit(async () => {
        const doc = MDocument.fromText(page.text);
        const parts = await doc.chunk({
          strategy: "recursive",
          maxSize: CHUNK_SIZE,
          overlap: CHUNK_OVERLAP,
        });
        parts.forEach((c, i) => {
          const t = (c.text ?? "").trim();
          if (!t) return;
          allChunks.push({
            pageId: page.id,
            pageNumber: page.pageNumber,
            chunkIndex: i,
            text: t,
          });
        });
      }),
    ),
  );
  // Re-number chunkIndex globally so it's stable per source.
  allChunks.sort(
    (a, b) => a.pageNumber - b.pageNumber || a.chunkIndex - b.chunkIndex,
  );
  allChunks.forEach((c, i) => (c.chunkIndex = i));
  console.log(`${allChunks.length} chunks`);

  // Embed in batches.
  process.stdout.write("    embed ... ");
  const embedder = openai.embedding(EMBEDDING_MODEL);
  const vectors: number[][] = [];
  for (let i = 0; i < allChunks.length; i += EMBED_BATCH) {
    const batch = allChunks.slice(i, i + EMBED_BATCH);
    const { embeddings } = await embedMany({
      model: embedder,
      values: batch.map((c) => c.text),
    });
    vectors.push(...embeddings);
    process.stdout.write(".");
  }
  console.log(` done (${vectors.length})`);

  // Bulk insert chunks. Drizzle has no first-class vector helper; use sql tagged.
  process.stdout.write("    insert chunks ... ");
  const INSERT_BATCH = 200;
  for (let i = 0; i < allChunks.length; i += INSERT_BATCH) {
    const slice = allChunks.slice(i, i + INSERT_BATCH);
    await db.insert(chunksTable).values(
      slice.map((c, j) => ({
        sourceId: source.id,
        pageId: c.pageId,
        chunkIndex: c.chunkIndex,
        text: c.text,
        headingPath: [] as string[],
        citationLabel: `p. ${c.pageNumber}`,
        tokenEstimate: tokenEstimate(c.text),
        embedding: vectors[i + j],
        metadata: { pageNumber: c.pageNumber },
      })),
    );
  }
  console.log("done");

  await markSourceIngested(db, source.id, sha);

  return { pages: pageRows.length, chunks: allChunks.length, skipped: false };
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is required.");
    process.exit(1);
  }
  if (!process.env.OPENAI_API_KEY) {
    console.error("OPENAI_API_KEY is required for embeddings.");
    process.exit(1);
  }

  const db = getDb();
  const targets = pickSources();
  console.log(`ingesting ${targets.length} source(s) (force=${args.force})\n`);

  let pages = 0;
  let chunks = 0;
  let skipped = 0;
  for (const s of targets) {
    try {
      const r = await ingestOne(db, s);
      pages += r.pages;
      chunks += r.chunks;
      if (r.skipped) skipped += 1;
    } catch (err) {
      console.error(`  ✗ ${s.id}: ${(err as Error).message}`);
    }
  }
  console.log(
    `\n${targets.length - skipped} ingested, ${skipped} skipped — ${pages} pages, ${chunks} chunks`,
  );
  process.exit(0);
}

main();
