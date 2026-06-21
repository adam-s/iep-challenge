import { describe, expect, it } from "vitest";
import { isFullTextIngestEligible } from "@/ingest/ingest-wwc-decisions";
import { searchSourceRegistry, sources } from "./source-registry";

describe("source registry validation surface", () => {
  it("contains public-domain WWC sources", () => {
    const wwcSources = sources.filter((source) => source.id.startsWith("wwc-"));

    expect(sources.length).toBeGreaterThan(0);
    expect(wwcSources.length).toBeGreaterThanOrEqual(30);
    expect(
      wwcSources.some(
        (source) =>
          source.rightsStatus === "public-domain" &&
          Boolean(source.fullTextPdfUrl),
      ),
    ).toBe(true);
  });

  it("uses parseable HTTP(S) URLs for source and full-text PDF links", () => {
    for (const source of sources) {
      const sourceUrl = new URL(source.url);
      expect(["http:", "https:"]).toContain(sourceUrl.protocol);

      if (source.fullTextPdfUrl) {
        const pdfUrl = new URL(source.fullTextPdfUrl);
        expect(["http:", "https:"]).toContain(pdfUrl.protocol);
      }
    }
  });

  it("keeps full-text ingest gated to public-domain sources", () => {
    for (const source of sources) {
      if (isFullTextIngestEligible(source)) {
        expect(source.rightsStatus).toBe("public-domain");
        expect(source.fullTextPdfUrl).toBeTruthy();
      } else if (source.rightsStatus !== "public-domain") {
        expect(isFullTextIngestEligible(source)).toBe(false);
      }
    }
  });

  it("keeps federal sources when a state jurisdiction is selected", () => {
    const results = searchSourceRegistry(
      "",
      { jurisdiction: "MA", audience: "all" },
      sources.length,
    );

    expect(results.some((source) => source.jurisdiction === "US")).toBe(true);
    expect(results.some((source) => source.jurisdiction === "MA")).toBe(true);
    expect(
      results.every((source) =>
        ["US", "MA"].includes(source.jurisdiction),
      ),
    ).toBe(true);
  });
});
