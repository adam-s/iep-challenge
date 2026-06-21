import { describe, it, expect, afterEach, beforeAll, vi } from "vitest";
import { createElement } from "react";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { renderInApp } from "@keystone/frontend-test-utils";
import type { Person } from "@keystone/plugin-caseload-common";
import { PeopleAdminPage } from "./PeopleAdminPage.js";
import { caseloadApiRef, type CaseloadClient } from "./api.js";

// Radix Select/Dialog need pointer-capture + ResizeObserver + scrollIntoView shims in happy-dom.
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

const PEOPLE: readonly Person[] = [
  { id: "casey", displayName: "Casey Brooks", kind: "case_manager", email: "casey@x.k12", active: true, createdAt: "", updatedAt: "", source: "manual", externalId: null, syncedAt: null },
  { id: "pat", displayName: "Pat Nguyen", kind: "family", email: null, active: false, createdAt: "", updatedAt: "", source: "manual", externalId: null, syncedAt: null },
];

function fakeClient() {
  const query = vi.fn(async () => ({ people: PEOPLE, total: PEOPLE.length, page: 1, pageSize: 25 }));
  return {
    client: {
      listPeople: { query },
      createPerson: { mutate: vi.fn() },
      updatePerson: { mutate: vi.fn() },
    } as unknown as CaseloadClient,
    query,
  };
}

describe("PeopleAdminPage", () => {
  it("renders the registry for an administrator — rows, status, pager, create affordance", async () => {
    renderInApp(createElement(PeopleAdminPage), {
      apis: [[caseloadApiRef, fakeClient().client]],
      principal: { id: "avery", kind: "administrator" },
    });
    await waitFor(() => expect(screen.getByText("Casey Brooks")).toBeTruthy());
    expect(screen.getByText("Pat Nguyen")).toBeTruthy();
    // Roles humanized; the soft-deactivated person reads Inactive.
    expect(screen.getByText("Case Manager")).toBeTruthy();
    expect(screen.getByText("Inactive")).toBeTruthy();
    expect(screen.getByText("Active")).toBeTruthy();
    // Create affordance + a single page in the pager (2 rows ≤ 25).
    expect(screen.getByRole("button", { name: /New person/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Page 1" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Page 2" })).toBeNull();
  });

  it("shows an administrators-only gate to a non-admin (no create button)", async () => {
    renderInApp(createElement(PeopleAdminPage), {
      apis: [[caseloadApiRef, fakeClient().client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByText("Administrators only.")).toBeTruthy());
    expect(screen.queryByRole("button", { name: /New person/ })).toBeNull();
  });
});
