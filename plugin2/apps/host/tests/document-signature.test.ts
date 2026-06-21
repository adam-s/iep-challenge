// signDocument is the data-layer commit for a §300.321 signature. A
// recorded posture+timestamp is a one-shot legal commitment: a replayed,
// double-submitted, or stale POST must not silently overwrite it. The
// precondition (signedAt IS NULL) lives in the UPDATE's WHERE clause so the
// guard survives a TOCTOU race, and a re-sign of a committed slot is
// rejected rather than no-op'd.

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestHost, type HostInstance } from "@plugin/runtime";
import { documentApiRef, type DocumentApi } from "@plugin/document";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import directoryPlugin from "@plugin/plugin-directory";
import documentPlugin from "@plugin/plugin-document";
import iepPlugin from "@plugin/plugin-iep";
import matterPlugin from "@plugin/plugin-matter";
import workflowPlugin from "@plugin/plugin-workflow";

interface Booted {
  readonly host: HostInstance;
  readonly docs: DocumentApi;
}

async function boot(): Promise<Booted> {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const dbClient = drizzle(sqlite);
  const { host } = await createTestHost({
    plugins: [
      breadcrumbPlugin,
      matterPlugin,
      workflowPlugin,
      documentPlugin,
      iepPlugin,
      directoryPlugin,
    ],
    dbClient,
  });
  return { host, docs: host.apiRegistry.get(documentApiRef) };
}

describe("signDocument — committed signatures are one-shot", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
    booted.docs.createDocument({
      id: "doc-sig",
      matterId: "demo-001",
      type: "iep",
      title: "IEP",
      profile: {},
      state: "draft",
      source: "district",
      authorPartyId: "casey-liu",
    });
    booted.docs.createSignatureRequirement({
      documentId: "doc-sig",
      partyId: "pat-rivera",
      role: "parent",
    });
  });

  it("first sign commits the posture and timestamp", () => {
    const sig = booted.docs.signDocument({
      documentId: "doc-sig",
      partyId: "pat-rivera",
      role: "parent",
      posture: "agree",
      at: "2026-01-01T00:00:00Z",
    });
    expect(sig?.posture).toBe("agree");
    expect(sig?.signedAt).toBe("2026-01-01T00:00:00Z");
  });

  it("re-signing a committed slot is rejected; the original posture survives", () => {
    booted.docs.signDocument({
      documentId: "doc-sig",
      partyId: "pat-rivera",
      role: "parent",
      posture: "agree",
      at: "2026-01-01T00:00:00Z",
    });
    expect(() =>
      booted.docs.signDocument({
        documentId: "doc-sig",
        partyId: "pat-rivera",
        role: "parent",
        posture: "disagree",
        at: "2026-02-02T00:00:00Z",
      }),
    ).toThrow(/already committed/);
    // The first commitment is intact — not overwritten to disagree.
    const sig = booted.docs
      .listSignaturesForDocument("doc-sig")
      .find((s) => s.partyId === "pat-rivera" && s.role === "parent");
    expect(sig?.posture).toBe("agree");
    expect(sig?.signedAt).toBe("2026-01-01T00:00:00Z");
  });

  it("signing a slot that was never provisioned returns undefined (no throw)", () => {
    const sig = booted.docs.signDocument({
      documentId: "doc-sig",
      partyId: "nobody",
      role: "parent",
      posture: "agree",
    });
    expect(sig).toBeUndefined();
  });
});
