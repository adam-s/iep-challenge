import { describe, expect, it } from "vitest";
import {
  latestAdminReturn,
  readAdminReturns,
  returnNotePreview,
} from "./returns";

describe("readAdminReturns", () => {
  it("returns [] when metadata is null/undefined", () => {
    expect(readAdminReturns(null)).toEqual([]);
    expect(readAdminReturns(undefined)).toEqual([]);
    expect(readAdminReturns({})).toEqual([]);
  });

  it("returns [] when adminReturns is not an array", () => {
    expect(readAdminReturns({ adminReturns: "x" })).toEqual([]);
    expect(readAdminReturns({ adminReturns: { note: "x" } })).toEqual([]);
  });

  it("filters malformed entries", () => {
    const result = readAdminReturns({
      adminReturns: [
        { note: "fix LRE", actorPersonId: "a", at: "2026-05-12T00:00:00Z" },
        { note: "missing fields" },
        null,
        { note: "ok", actorPersonId: "b", at: "2026-05-13T00:00:00Z" },
      ],
    });
    expect(result).toHaveLength(2);
    expect(result[0].note).toBe("fix LRE");
    expect(result[1].note).toBe("ok");
  });
});

describe("latestAdminReturn", () => {
  it("returns null when no returns", () => {
    expect(latestAdminReturn({})).toBeNull();
  });

  it("returns the most recent by `at` timestamp regardless of order", () => {
    const latest = latestAdminReturn({
      adminReturns: [
        { note: "older", actorPersonId: "a", at: "2026-05-10T12:00:00Z" },
        { note: "newest", actorPersonId: "b", at: "2026-05-12T14:00:00Z" },
        { note: "middle", actorPersonId: "c", at: "2026-05-11T08:00:00Z" },
      ],
    });
    expect(latest?.note).toBe("newest");
  });
});

describe("returnNotePreview", () => {
  it("returns the trimmed note when within limit", () => {
    expect(returnNotePreview("  short  ")).toBe("short");
  });

  it("truncates with ellipsis", () => {
    const long = "x".repeat(80);
    const preview = returnNotePreview(long, 20);
    expect(preview).toHaveLength(20);
    expect(preview.endsWith("…")).toBe(true);
  });
});
