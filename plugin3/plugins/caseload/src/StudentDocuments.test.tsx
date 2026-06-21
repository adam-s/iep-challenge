/**
 * StudentDocuments — render coverage over the documents-of-record DTO. Mounts the
 * Files tab with a stub caseloadApiRef (no network): the rows render with humane
 * type/status labels, the empty state shows, and EXPANDING a row reveals its
 * version history (newest-first). The FERPA gating + the documents-of-record
 * allowlist are the SERVER's job (covered in caseload-backend/index.boot.test.ts) —
 * here we only prove the renderer.
 */
import { describe, it, expect, afterEach } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderInApp } from "@keystone/frontend-test-utils";
import type { DocumentRecordView, DocumentVersionView, DocumentDiffView } from "@keystone/plugin-caseload-common";
import { caseloadApiRef, type CaseloadClient } from "./api.js";
import { StudentDocuments } from "./StudentDocuments.js";

/** A stub caseload client — the `documents` list + per-document `documentHistory` + `documentDiff`. */
function fakeClient(
  docs: readonly DocumentRecordView[],
  history: readonly DocumentVersionView[] = [],
  diff: DocumentDiffView = { versionN: 1, baseVersionN: null, fields: [] },
): CaseloadClient {
  return {
    documents: { query: async () => docs },
    documentHistory: { query: async () => history },
    documentDiff: { query: async () => diff },
  } as unknown as CaseloadClient;
}

function renderTab(
  docs: readonly DocumentRecordView[],
  history: readonly DocumentVersionView[] = [],
  diff?: DocumentDiffView,
) {
  return renderInApp(createElement(StudentDocuments, { matterId: "m-theo" }), {
    apis: [[caseloadApiRef, fakeClient(docs, history, diff)]],
    principal: { id: "casey", kind: "case_manager" },
  });
}

const ROWS: readonly DocumentRecordView[] = [
  { id: "iep-m-theo", type: "iep", title: "Theo — Annual IEP", authorPartyId: "casey", state: "draft", updatedAt: "2026-05-31T00:00:00.000Z" },
  { id: "notice-1", type: "meeting_notice", title: "Meeting notice — Annual", authorPartyId: "casey", state: "sent", updatedAt: "2026-05-05T00:00:00.000Z" },
  { id: "pwn-1", type: "pwn", title: "PWN — Placement", authorPartyId: "casey", state: "acknowledged", updatedAt: "2023-05-20T00:00:00.000Z" },
];

afterEach(() => cleanup());

describe("StudentDocuments", () => {
  it("renders a row per document with humane type + status labels", async () => {
    renderTab(ROWS);
    await waitFor(() => expect(screen.getByText("Theo — Annual IEP")).toBeTruthy());
    // Humane labels, not the raw type/state strings ("pwn" → "Prior written
    // notice", "meeting_notice" → "Meeting notice", "draft" → "Draft").
    expect(screen.getByText("Prior written notice")).toBeTruthy();
    expect(screen.getAllByText("Meeting notice").length).toBeGreaterThan(0);
    expect(screen.getByText("Draft")).toBeTruthy();
    expect(screen.getByText("Acknowledged")).toBeTruthy();
    // The raw type string never leaks to a cell.
    expect(screen.queryByText("meeting_notice")).toBeNull();
  });

  it("expanding a row reveals its version history, newest first", async () => {
    renderTab(ROWS, [
      { versionN: 1, changeSummary: "Created", createdByPartyId: "casey", createdAt: "2026-04-20T00:00:00.000Z" },
      { versionN: 2, changeSummary: "Updated present levels", createdByPartyId: "casey", createdAt: "2026-05-12T00:00:00.000Z" },
    ]);
    await waitFor(() => expect(screen.getByText("Theo — Annual IEP")).toBeTruthy());
    // The history isn't fetched until the row is expanded.
    expect(screen.queryByText("Updated present levels")).toBeNull();
    fireEvent.click(screen.getByText("Theo — Annual IEP"));
    await waitFor(() => expect(screen.getByText("Updated present levels")).toBeTruthy());
    // Both versions render, newest-first (v2 before v1 in the DOM).
    const v2 = screen.getByText("v2");
    const v1 = screen.getByText("v1");
    expect(v2.compareDocumentPosition(v1) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("clicking a version reveals its redline (the per-field diff)", async () => {
    renderTab(
      ROWS,
      [
        { versionN: 1, changeSummary: "Created", createdByPartyId: "casey", createdAt: "2026-04-20T00:00:00.000Z" },
        { versionN: 2, changeSummary: "Updated present levels", createdByPartyId: "casey", createdAt: "2026-05-12T00:00:00.000Z" },
      ],
      {
        versionN: 2,
        baseVersionN: 1,
        fields: [
          { path: "profile.body.goals", kind: "added", before: null, after: "Read 110 WPM" },
          { path: "profile.body.presentLevels", kind: "changed", before: "old levels", after: "new levels" },
        ],
      },
    );
    await waitFor(() => expect(screen.getByText("Theo — Annual IEP")).toBeTruthy());
    fireEvent.click(screen.getByText("Theo — Annual IEP")); // expand the document → history
    await waitFor(() => expect(screen.getByText("Updated present levels")).toBeTruthy());
    // The redline isn't fetched until a VERSION is clicked.
    expect(screen.queryByText("profile.body.presentLevels")).toBeNull();
    fireEvent.click(screen.getByText("Updated present levels"));
    await waitFor(() => expect(screen.getByText("profile.body.presentLevels")).toBeTruthy());
    // The changed leaf shows before (struck) + after; the added leaf shows its path.
    expect(screen.getByText("old levels")).toBeTruthy();
    expect(screen.getByText("new levels")).toBeTruthy();
    expect(screen.getByText("profile.body.goals")).toBeTruthy();
  });

  it("shows an empty state when there are no documents of record", async () => {
    renderTab([]);
    await waitFor(() => expect(screen.getByText(/No documents of record/)).toBeTruthy());
  });
});
