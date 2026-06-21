import { describe, it, expect, afterEach, beforeAll, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderInApp } from "@keystone/frontend-test-utils";
import { eventsApiRef, type EventsApi } from "@keystone/frontend-plugin-api";
import { CASELOAD_TOPIC, type CaseloadRow } from "@keystone/plugin-caseload-common";
import { Route, Routes } from "react-router-dom";
import { CaseloadPage } from "./CaseloadPage.js";
import { StudentDetailPage } from "./StudentDetailPage.js";
import { caseloadApiRef, type CaseloadClient } from "./api.js";

const rows: readonly CaseloadRow[] = [
  { matterId: "m-1", studentName: "Sam Carter", cells: {} },
  {
    matterId: "m-2",
    studentName: "Ada Lovelace",
    cells: {
      iepStatus: { kind: "iepStatus", label: "In force", tone: "success" },
      reviewDue: { kind: "reviewDue", label: "Due soon", tone: "warning" },
    },
  },
];

/** A stub tRPC client returning a fixed caseload. */
function fakeClient(data: readonly CaseloadRow[] = rows) {
  const query = vi.fn(async () => data);
  return { client: { list: { query } } as unknown as CaseloadClient, query };
}

// Radix DropdownMenu uses pointer-capture + ResizeObserver + scrollIntoView,
// which happy-dom doesn't implement. Shim them so the menu can open in tests.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
});

afterEach(() => cleanup());

describe("CaseloadPage", () => {
  it("renders a row per student from the list query", async () => {
    renderInApp(createElement(CaseloadPage), {
      apis: [[caseloadApiRef, fakeClient().client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByText("Sam Carter")).toBeTruthy());
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
  });

  it("renders the status columns (header + chips) — IEP status and the Annual review compliance cell", async () => {
    renderInApp(createElement(CaseloadPage), {
      apis: [[caseloadApiRef, fakeClient().client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByText("Ada Lovelace")).toBeTruthy());
    // Column headers.
    expect(screen.getByText("IEP status")).toBeTruthy();
    expect(screen.getByText("Annual review")).toBeTruthy();
    // Ada's cells render as chips; Sam (empty cells) shows neither.
    expect(screen.getByText("In force")).toBeTruthy();
    expect(screen.getByText("Due soon")).toBeTruthy();
  });

  it("the student name links straight to the detail page", async () => {
    renderInApp(createElement(CaseloadPage), {
      apis: [[caseloadApiRef, fakeClient().client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    // The name is a real link (role "link"), not a toggle button — clicking it
    // navigates to the student. (The route ref resolves to a real href; the test
    // app doesn't mount the target, so we assert it's a navigable anchor.)
    const link = await screen.findByRole("link", { name: "Sam Carter" });
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).not.toBeNull();
  });

  it("renders a kebab actions menu per row", async () => {
    renderInApp(createElement(CaseloadPage), {
      apis: [[caseloadApiRef, fakeClient().client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByText("Sam Carter")).toBeTruthy());
    const kebabs = screen.getAllByRole("button", { name: /^Actions for / });
    expect(kebabs).toHaveLength(rows.length);
  });

  it("the kebab menu has a 'View student' link to the student detail page", async () => {
    renderInApp(createElement(CaseloadPage), {
      apis: [[caseloadApiRef, fakeClient().client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    const kebab = await screen.findByRole("button", { name: "Actions for Sam Carter" });
    fireEvent.pointerDown(kebab, { button: 0, ctrlKey: false, pointerType: "mouse" });
    const item = await screen.findByRole("menuitem", { name: "View student" });
    // It's a real anchor (right-clickable / open-in-new-tab), not just an onClick.
    expect(item.tagName).toBe("A");
    expect(item.getAttribute("href")).not.toBeNull();
  });

  it("shows the New student button to a case manager (the create affordance)", async () => {
    renderInApp(createElement(CaseloadPage), {
      apis: [[caseloadApiRef, fakeClient().client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByText("Sam Carter")).toBeTruthy());
    expect(screen.getByRole("button", { name: /New student/ })).toBeTruthy();
  });

  it("hides the New student button from a family viewer (no create rights)", async () => {
    renderInApp(createElement(CaseloadPage), {
      apis: [[caseloadApiRef, fakeClient().client]],
      principal: { id: "pat", kind: "family" },
    });
    await waitFor(() => expect(screen.getByText("Sam Carter")).toBeTruthy());
    expect(screen.queryByRole("button", { name: /New student/ })).toBeNull();
  });

  it("refetches when a CASELOAD_TOPIC event fires (realtime invalidation key matches)", async () => {
    const { client, query } = fakeClient();
    // A controllable events api: capture the topic listener so the test can fire it.
    const listeners = new Map<string, (d: unknown) => void>();
    const events: EventsApi = {
      subscribe: (topic, listener) => {
        listeners.set(topic, listener);
        return () => listeners.delete(topic);
      },
    };
    renderInApp(createElement(CaseloadPage), {
      apis: [
        [caseloadApiRef, client],
        [eventsApiRef, events],
      ],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(query).toHaveBeenCalledTimes(1));
    // Fire the surface topic → the hook invalidates the SAME key the query uses → refetch.
    listeners.get(CASELOAD_TOPIC)?.(undefined);
    await waitFor(() => expect(query).toHaveBeenCalledTimes(2));
  });

  it("shows an empty state when the caseload is empty", async () => {
    renderInApp(createElement(CaseloadPage), {
      apis: [[caseloadApiRef, fakeClient([]).client]],
      principal: { id: "stranger", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByText(/No students on your caseload yet/)).toBeTruthy());
  });
});

describe("StudentDetailPage", () => {
  // The header reads the student's name from the caseload list (useCaseload), so the
  // frame needs that one query stubbed; an empty list → the neutral "Student" fallback.
  const frameClient = { list: { query: async () => [] } } as unknown as CaseloadClient;

  it("frames the detail surface at /student/:matterId", async () => {
    renderInApp(
      createElement(Routes, null, createElement(Route, { path: "/student/:matterId", element: createElement(StudentDetailPage) })),
      { apis: [[caseloadApiRef, frameClient]], routerEntries: ["/student/m-sam"], principal: { id: "casey", kind: "case_manager" } },
    );
    await waitFor(() => expect(screen.getByRole("heading", { name: "Student" })).toBeTruthy());
  });
});
