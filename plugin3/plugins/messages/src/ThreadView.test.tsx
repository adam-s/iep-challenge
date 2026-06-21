/**
 * ThreadView renders a document's conversation: the document title, the main
 * message (first comment) + the rest as comments, and a composer. Data comes from
 * a fake messages client; this is the unit proof the thin renderer wires up.
 */
import { describe, it, expect, afterEach } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { renderInApp } from "@keystone/frontend-test-utils";
import { eventsApiRef, type EventsApi } from "@keystone/frontend-plugin-api";
import type { DocumentThread } from "@keystone/plugin-messages-core-common";
import { ThreadView } from "./ThreadView.js";
import { messagesApiRef, type MessagesClient } from "./api.js";

const THREAD: DocumentThread = {
  document: {
    id: "iep-1",
    matterId: "m-1",
    type: "iep",
    state: "draft",
    title: "Annual IEP — 2026",
    authorPartyId: "casey",
    previewLine: "",
    createdAt: "2026-05-01T00:00:00.000Z",
  },
  comments: [
    { id: "c1", matterId: "m-1", authorPartyId: "casey", subject: "Opening", body: "Opening the annual IEP for review.", recipientPartyIds: ["pat"], threadRootId: "iep-1", createdAt: "2026-05-02T00:00:00.000Z" },
    { id: "c2", matterId: "m-1", authorPartyId: "pat", subject: "Re", body: "A question about goals.", recipientPartyIds: ["casey"], threadRootId: "iep-1", createdAt: "2026-05-03T00:00:00.000Z" },
  ],
  events: [],
};

const noopEvents: EventsApi = { subscribe: () => () => undefined };

function fakeClient(thread: DocumentThread): MessagesClient {
  return {
    getDocumentThread: { query: async () => thread },
    commentOnDocument: { mutate: async () => ({ messageId: "x", threadRootId: thread.document.id }) },
  } as unknown as MessagesClient;
}

afterEach(() => cleanup());

describe("ThreadView", () => {
  it("renders the document title, the main message + comments, and a composer", async () => {
    renderInApp(<ThreadView documentId="iep-1" />, {
      apis: [
        [messagesApiRef, fakeClient(THREAD)],
        [eventsApiRef, noopEvents],
      ],
      principal: { id: "casey", kind: "case_manager" },
    });

    await waitFor(() => expect(screen.getByText("Annual IEP — 2026")).toBeTruthy());
    expect(screen.getByText("Opening the annual IEP for review.")).toBeTruthy();
    expect(screen.getByText("A question about goals.")).toBeTruthy();
    expect(screen.getByPlaceholderText("Add a comment…")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Comment" })).toBeTruthy();
    // the IEP's state surfaces as the PR-state pill (draft → "Draft")
    expect(screen.getByText("Draft")).toBeTruthy();
  });

  it("maps an active IEP to an 'In effect' state pill", async () => {
    renderInApp(<ThreadView documentId="iep-1" />, {
      apis: [
        [messagesApiRef, fakeClient({ ...THREAD, document: { ...THREAD.document, state: "active" } })],
        [eventsApiRef, noopEvents],
      ],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByText("In effect")).toBeTruthy());
  });

  it("interleaves typed timeline events (opened · signed · in effect) with comments", async () => {
    const withEvents: DocumentThread = {
      ...THREAD,
      document: { ...THREAD.document, state: "active" },
      events: [
        { id: "e-open", kind: "opened", at: "2026-05-01T00:00:00.000Z", actor: "casey" },
        { id: "e-sig", kind: "signed", at: "2026-05-04T00:00:00.000Z", actor: "pat", role: "parent", posture: "agree" },
        { id: "e-state", kind: "state_change", at: "2026-05-05T00:00:00.000Z", toState: "active" },
      ],
    };
    renderInApp(<ThreadView documentId="iep-1" />, {
      apis: [
        [messagesApiRef, fakeClient(withEvents)],
        [eventsApiRef, noopEvents],
      ],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByText(/opened this IEP/)).toBeTruthy());
    expect(screen.getByText(/signed as parent/)).toBeTruthy();
    expect(screen.getByText("in effect")).toBeTruthy();
  });

  it("shows an empty-state line when there are no comments yet", async () => {
    renderInApp(<ThreadView documentId="iep-1" />, {
      apis: [
        [messagesApiRef, fakeClient({ ...THREAD, comments: [] })],
        [eventsApiRef, noopEvents],
      ],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByText(/No comments yet/)).toBeTruthy());
  });
});
