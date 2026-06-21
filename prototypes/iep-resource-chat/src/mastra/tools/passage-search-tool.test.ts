import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildSourceIdWarning } from "./passage-search-tool";

describe("passage source-id validation warning", () => {
  it("distinguishes mixed invalid ids from all-invalid ids", () => {
    expect(
      buildSourceIdWarning({
        requestedIds: ["valid-source", "made-up-source"],
        droppedIds: ["made-up-source"],
        validIds: ["valid-source"],
      }),
    ).toContain("Searched only the remaining valid sourceIds.");

    expect(
      buildSourceIdWarning({
        requestedIds: ["made-up-source"],
        droppedIds: ["made-up-source"],
        validIds: null,
      }),
    ).toContain("Searched all sources instead.");
  });

  it("omits the warning when no source ids were dropped", () => {
    expect(
      buildSourceIdWarning({
        requestedIds: ["valid-source"],
        droppedIds: [],
        validIds: ["valid-source"],
      }),
    ).toBeUndefined();
  });

  it("keeps jurisdiction, audience, and source-id filters on both retrieval arms", () => {
    const source = readFileSync(
      resolve(process.cwd(), "src/mastra/tools/passage-search-tool.ts"),
      "utf8",
    );
    const vecArm = source.match(/WITH vec AS \([\s\S]*?\),\n\s*fts AS/)?.[0];
    const ftsArm = source.match(/fts AS \([\s\S]*?\),\n\s*fused AS/)?.[0];

    expect(vecArm).toContain("AND ${jurisdictionFilter}");
    expect(vecArm).toContain("AND ${audienceFilter}");
    expect(vecArm).toContain("AND ${idFilter}");
    expect(ftsArm).toContain("AND ${jurisdictionFilter}");
    expect(ftsArm).toContain("AND ${audienceFilter}");
    expect(ftsArm).toContain("AND ${idFilter}");
  });

  // Catches the SURVIVED page-number mutation: the citation chain
  //   chunks.page_id → document_pages.id → page_number
  // is load-bearing for the "p. N" anchor in every citation. A regression
  // that replaces `dp.page_number` with NULL or drops the LEFT JOIN
  // silently degrades every passage to "no page" — no functional error,
  // just a quietly weaker product. This test pins both halves of the
  // chain into the SQL template.
  it("preserves the page-anchored citation chain in the SELECT projection", () => {
    const source = readFileSync(
      resolve(process.cwd(), "src/mastra/tools/passage-search-tool.ts"),
      "utf8",
    );
    const finalSelect = source.match(
      /SELECT c\.id AS chunk_id,[\s\S]*?LIMIT \$\{lim\};/,
    )?.[0];
    expect(finalSelect, "final SELECT must exist").toBeDefined();
    expect(finalSelect).toContain("dp.page_number");
    expect(finalSelect).toContain("LEFT JOIN document_pages dp ON dp.id = c.page_id");

    // Row → output mapping must surface page_number to the caller.
    const mapping = source.match(/results\s*=\s*list\.map\([\s\S]*?\}\)\);/)?.[0];
    expect(mapping, "row mapping must exist").toBeDefined();
    expect(mapping).toContain("pageNumber: r.page_number");
  });
});
