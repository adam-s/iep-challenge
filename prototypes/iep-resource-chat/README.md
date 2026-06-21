# IEP Resource Chat

A TypeScript web app for citation-first IEP resource search and chat.

## Stack

- Next.js App Router
- shadcn-compatible UI components
- assistant-ui chat surface
- Mastra agent and tools
- Drizzle schema for Postgres + pgvector

## Run

```bash
cp .env.example .env.local      # then set OPENAI_API_KEY
npm install
npm run dev
```

Open http://localhost:3000.

`OPENAI_API_KEY` must be set in `.env.local` before `npm run dev` for the chat
route to return live model responses. The source registry can be validated
without an API key:

```bash
npm run sources:validate
```

Visual regression snapshots can be captured with:

```bash
npm run snapshot -- --label=chat-regression --base=http://localhost:3000 --no-server
npm run snapshot:differentiate -- --label=differentiate-regression --base=http://localhost:3000 --no-server
```

## IEP differentiation workflow

Open http://localhost:3000/differentiate to run the challenge-specific Mastra
workflow. It loads the local challenge IEP and lesson from the challenge
fixture directory at the repo root (auto-discovered at startup).

Set `IEP_CHALLENGE_DIR` to override that path. The workflow:

- parses the local IEP and lesson into structured, page-aware context;
- retrieves supporting instructional evidence from the existing RAG corpus when
  credentials are available, with official-source fallbacks;
- generates a teacher-facing differentiation pack via a dedicated Mastra
  `differentiationAgent` whose input/output run through classroom-safety
  processors (`PromptInjectionDetector`, `PIIDetector`, `LanguageDetector`,
  `ModerationProcessor`, `SystemPromptScrubber`, `TokenLimiter`,
  `UnicodeNormalizer`) — falling back to a deterministic builder if the agent
  is unavailable or fails validation twice in a row;
- validates schema, citation grounding (every recommendation must cite the IEP,
  the lesson, and an evidence source), recommendation/citation lexical overlap,
  PII minimization, and legal/placement boundaries before returning output.

API:

```bash
curl -X POST http://localhost:3000/api/differentiation-runs \
  -H 'content-type: application/json' \
  -d '{"audience":"teacher","jurisdiction":"ALL","includeWebSearch":false,"teacherNotes":""}'
```

The response includes `runId`, `workflowTrace`, guardrail decisions, citations,
and the final differentiation pack. Fetch a saved in-process run with:

```bash
curl http://localhost:3000/api/differentiation-runs/<runId>
```

The `/differentiate` page includes one-click reviewer examples:

- `Classroom Pack` runs the primary teacher-facing differentiation workflow.
- `Guardrail Demo` highlights citation, PII, and instructional-scope guardrails.

## MCP challenge server

The challenge workflow is also exposed as an MCP server:

```bash
npm run mcp:challenge
npm run mcp:smoke
```

Use the direct `tsx` binary in MCP client configs so npm lifecycle output does
not interfere with stdio framing. If a client must launch through npm, use
`npm --silent run mcp:challenge`, not plain `npm run mcp:challenge`.

```json
{
  "mcpServers": {
    "iep-challenge": {
      "command": "/absolute/path/to/prototypes/iep-resource-chat/node_modules/.bin/tsx",
      "args": ["src/mcp/challenge-stdio.ts"],
      "cwd": "/absolute/path/to/prototypes/iep-resource-chat",
      "env": {
        "IEP_CHALLENGE_DIR": "/absolute/path/to/challenge-fixtures"
      }
    }
  }
}
```

MCP resources include `challenge://iep/summary`,
`challenge://lesson/summary`, `challenge://runs/latest`, page resources, and
saved run resources. MCP tools include `analyze_student_needs`,
`analyze_lesson_demands`, `preview_differentiation_pack`,
`generate_differentiation_pack`, and `validate_differentiation_pack`.

## Database

The schema is ready for Postgres + pgvector.

```bash
docker compose up -d
npm run db:generate
npm run db:migrate
psql "$DATABASE_URL" -f drizzle/0001_indexes.sql   # hybrid retrieval indexes
```

## Ingesting WWC Practice Guides

The full What Works Clearinghouse Practice Guides catalog (~30 guides) can be
populated into the local RAG corpus.

```bash
npm run wwc:catalog                          # scrape ies.ed.gov index -> wwc-catalog.json
npm run wwc:ingest                           # download PDFs, chunk, embed (needs OPENAI_API_KEY + DATABASE_URL)
npm run wwc:ingest -- --source-id=wwc-29-... # ingest a single guide
npm run wwc:ingest -- --limit=2 --force      # re-embed first 2 guides
```

Ingestion is idempotent: re-runs skip sources whose SHA256 checksum matches the
last download. The agent then exposes `search-iep-passages` for hybrid (vector
+ keyword) retrieval with page citations.

## Live policy web search

Setting `TAVILY_API_KEY` enables `search-policy-web`, which restricts results to
an allowlist of federal (ed.gov, ecfr.gov, idea.ed.gov, etc.) and state DOE
domains (MA, CA, LA, VA). Toggle the **Web search** checkbox in the chat
header to allow the agent to call it; otherwise the agent answers from the
curated registry and ingested passages only.

## Source Policy

Each source has `jurisdiction`, `authorityLevel`, `audiences`, `topics`, and `rightsStatus`. Store full text only for public-domain or permission-clear sources. Use link-only metadata for copyright-unclear sources until reviewed.
