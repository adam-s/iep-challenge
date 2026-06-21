-- Hybrid-retrieval indexes on chunks. Run after `db:generate`/`db:migrate`
-- has created the chunks table.
--
-- Apply manually with:
--   psql "$DATABASE_URL" -f drizzle/0001_indexes.sql

CREATE INDEX IF NOT EXISTS chunks_embedding_ivfflat
  ON chunks USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

CREATE INDEX IF NOT EXISTS chunks_text_fts
  ON chunks USING gin (to_tsvector('english', text));

CREATE INDEX IF NOT EXISTS chunks_source_id ON chunks (source_id);
CREATE INDEX IF NOT EXISTS document_pages_source_id ON document_pages (source_id);
