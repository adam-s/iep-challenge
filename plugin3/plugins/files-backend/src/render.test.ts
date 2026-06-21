/**
 * The print renderer is a pure function — unit-tested directly. Two properties
 * the red team flagged: it ESCAPES every interpolated value (no stored-XSS via
 * body text, signer id, or title), and it renders ONLY the model's declared
 * sections — an internal/unmodeled body key is the SECOND line of defense
 * (P6's strict schema is the first), so a model WITHOUT a strict schema still
 * can't leak an undeclared field onto a family-visible instrument.
 */
import { describe, it, expect } from "vitest";
import type { Document, DocumentModel, DocumentSignature } from "@keystone/plugin-document-common";
import { renderDocumentHtml } from "./render.js";

const baseDoc = (profile: Record<string, unknown>): Document => ({
  id: "iep-1",
  matterId: "m-1",
  type: "iep",
  title: "Quinn — IEP 2026",
  profile,
  state: "active",
  source: "composer",
  authorPartyId: "casey",
  previewLine: "",
  createdAt: "2026-05-01T00:00:00.000Z",
  updatedAt: "2026-05-20T00:00:00.000Z",
});

const model: DocumentModel = {
  id: "iep",
  label: "Individualized Education Program",
  classification: "A_legal",
  // A LAX model (no strict schema) — proves the renderer allowlist stands alone.
  profileSchema: { safeParse: () => ({ success: true }) },
  bodyKey: "body",
  sectionLabels: { goals: "This year's goals", services: "Services and supports" },
};

const sig: DocumentSignature = {
  id: "iep-1-pat-parent",
  documentId: "iep-1",
  partyId: "pat",
  role: "parent",
  requiredBy: null,
  signedAt: "2026-05-22T10:00:00.000Z",
  signatureBlob: null,
  posture: "agree",
  signedVersionN: 2,
  stale: false,
  revokedAt: null,
};

describe("renderDocumentHtml", () => {
  it("renders ONLY declared sections — an undeclared body key never surfaces", () => {
    const html = renderDocumentHtml({
      doc: baseDoc({ body: { goals: "Public goal text", staffOnlyScratch: "INTERNAL — do not disclose" } }),
      model,
      matterTitle: "Quinn Rivera",
      signatures: [sig],
    });
    expect(html).toContain("Public goal text");
    expect(html).not.toContain("INTERNAL — do not disclose");
    expect(html).not.toContain("staffOnlyScratch");
  });

  it("ESCAPES body text, the title, and signer fields (no stored-XSS)", () => {
    const html = renderDocumentHtml({
      doc: { ...baseDoc({ body: { goals: 'Reading <script>alert(1)</script> & writing' } }), title: 'IEP <img src=x onerror="bad">' },
      model,
      matterTitle: "Quinn Rivera",
      signatures: [{ ...sig, partyId: '<b>pat</b>' }],
    });
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain('<img src=x onerror');
    expect(html).toContain("&lt;b&gt;pat&lt;/b&gt;");
    expect(html).toContain("This year&#39;s goals"); // the label's apostrophe, escaped
  });

  it("a declined render reads as a RESPONSE record, never 'Executed'", () => {
    const html = renderDocumentHtml({
      doc: baseDoc({ body: { goals: "g" } }),
      model,
      matterTitle: "Quinn Rivera",
      signatures: [{ ...sig, posture: "disagree" }],
      executionNote: "Record of the family's response, frozen 2026-05-22 (version 2).",
    });
    expect(html).toContain("Record of the family&#39;s response");
    expect(html).not.toContain("Executed");
  });
});
