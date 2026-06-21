# IEP Resource Chat Architecture

The app is intentionally layered:

1. Source registry: curated URLs with jurisdiction, authority, audience, topics, and rights status.
2. Deep ingestion: page-aware extraction for permission-clear PDFs and web pages.
3. Retrieval: hybrid full-text plus vector search, filtered by jurisdiction and audience.
4. Mastra agent: answers through tools and labels law, guidance, evidence, and parent resources.
5. Chat UI: assistant-ui and shadcn components in a Next.js app.

The first runnable version uses the source registry as a metadata search tool. The next implementation step is to ingest the WWC grades 4-9 reading guide PDF into `document_pages`, `chunks`, and `extracted_resources`, then add `pgvector` retrieval to the source-search tool.

## Data Priority

Priority 1 sources include IDEA regulations, OSEP guidance, FERPA, WWC grades 4-9 reading intervention, and the NY/MA/VA/LA state packs.

For copyright-unclear sources, store metadata and links first. Store full text only after rights status is clear enough for the intended use.
