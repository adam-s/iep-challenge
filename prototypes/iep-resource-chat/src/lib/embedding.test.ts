import { describe, expect, it } from "vitest";
import { chunksTable } from "@/db/schema";
import { EMBEDDING_DIMENSIONS, EMBEDDING_MODEL } from "./embedding";

describe("embedding invariants", () => {
  it("keeps the embedding model and pgvector dimensions paired", () => {
    const embeddingColumn = chunksTable.embedding as unknown as {
      config: { dimensions: number };
      dimensions: number;
    };

    expect(EMBEDDING_MODEL).toBe("text-embedding-3-small");
    expect(EMBEDDING_DIMENSIONS).toBe(1536);
    expect(embeddingColumn.config.dimensions).toBe(EMBEDDING_DIMENSIONS);
    expect(embeddingColumn.dimensions).toBe(EMBEDDING_DIMENSIONS);
  });
});
