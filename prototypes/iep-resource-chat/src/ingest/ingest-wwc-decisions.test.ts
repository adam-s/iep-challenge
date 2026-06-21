import { describe, expect, it } from "vitest";
import type { Source } from "@/data/source-types";
import {
  isFullTextIngestEligible,
  shouldSkipIngest,
} from "./ingest-wwc-decisions";

function source(overrides: Partial<Source>): Source {
  return {
    id: "test-source",
    title: "Test Source",
    url: "https://example.gov/source",
    publisher: "Example",
    jurisdiction: "US",
    authorityLevel: "evidence-guide",
    sourceType: "practice guide",
    rightsStatus: "public-domain",
    audiences: ["teacher"],
    topics: ["reading"],
    summary: "A test source.",
    ingestPriority: 1,
    ...overrides,
  };
}

describe("WWC ingest decisions", () => {
  it("skips only when checksum matches, chunks exist, and force is false", () => {
    expect(
      shouldSkipIngest({
        force: false,
        existingChecksum: "abc",
        newChecksum: "abc",
        chunkCount: 10,
      }),
    ).toBe(true);
    expect(
      shouldSkipIngest({
        force: true,
        existingChecksum: "abc",
        newChecksum: "abc",
        chunkCount: 10,
      }),
    ).toBe(false);
    expect(
      shouldSkipIngest({
        force: false,
        existingChecksum: "abc",
        newChecksum: "def",
        chunkCount: 10,
      }),
    ).toBe(false);
    expect(
      shouldSkipIngest({
        force: false,
        existingChecksum: "abc",
        newChecksum: "abc",
        chunkCount: 0,
      }),
    ).toBe(false);
  });

  it("allows full-text ingest only for public-domain sources with PDF URLs", () => {
    expect(
      isFullTextIngestEligible(
        source({ fullTextPdfUrl: "https://example.gov/source.pdf" }),
      ),
    ).toBe(true);
    expect(
      isFullTextIngestEligible(
        source({
          fullTextPdfUrl: "https://example.gov/source.pdf",
          rightsStatus: "copyright-check-required",
        }),
      ),
    ).toBe(false);
    expect(isFullTextIngestEligible(source({ fullTextPdfUrl: null }))).toBe(
      false,
    );
  });
});
