import { describe, expect, it } from "vitest";
import { rankResources, RESOURCE_CATALOG } from "./catalog";

describe("rankResources", () => {
  it("returns nothing for empty queries", () => {
    expect(rankResources({ q: "" })).toEqual([]);
    expect(rankResources({ q: "   " })).toEqual([]);
  });

  it("ranks IEP team queries to §300.321 above §300.320", () => {
    const ranked = rankResources({ q: "iep team participants" });
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked[0].source.id).toBe("idea-300-321");
  });

  it("ranks manifestation queries to §300.530", () => {
    const ranked = rankResources({ q: "manifestation determination" });
    expect(ranked[0].source.id).toBe("idea-300-530");
  });

  it("filters by jurisdiction", () => {
    const us = rankResources({
      q: "autism supplement",
      jurisdiction: "US",
    });
    const tx = rankResources({
      q: "autism supplement",
      jurisdiction: "TX",
    });
    expect(tx.some((r) => r.source.id === "tx-19-tac-89-1055")).toBe(true);
    expect(us.some((r) => r.source.id === "tx-19-tac-89-1055")).toBe(false);
  });

  it("filters by audience", () => {
    const parent = rankResources({ q: "lre placement", audience: "parent" });
    expect(parent.length).toBeGreaterThan(0);
    expect(parent.every((r) => r.source.audiences.includes("parent"))).toBe(
      true,
    );
  });

  it("never invents sources — every result is in the catalog", () => {
    const ranked = rankResources({ q: "transition postsecondary" });
    for (const r of ranked) {
      expect(RESOURCE_CATALOG.find((s) => s.id === r.source.id)).toBeTruthy();
    }
  });
});
