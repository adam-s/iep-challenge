import { describe, it, expect, afterEach, beforeAll, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { renderInApp } from "@keystone/frontend-test-utils";
import { NewStudent } from "./NewStudent.js";
import { caseloadApiRef, type CaseloadClient } from "./api.js";

// Radix Dialog uses pointer-capture + ResizeObserver + scrollIntoView, which
// happy-dom doesn't implement. Shim them so the dialog can open in tests.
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

/** A stub client: createStudent resolves to a fixed id; no guardian candidates. */
function fakeClient() {
  const mutate = vi.fn(async () => ({ matterId: "m-new" }));
  const client = {
    createStudent: { mutate },
    listGuardianCandidates: { query: async () => [] },
  } as unknown as CaseloadClient;
  return { client, mutate };
}

describe("NewStudent", () => {
  // The positive payload (existing vs. new guardian, trimming, relationship, the
  // GUARDIAN_OF edge) is asserted end-to-end in caseload-backend's createStudent
  // boot test and confirmed by render-verify — driving Radix Select + the cmdk
  // Combobox reliably in happy-dom isn't worth the brittleness. Here we pin the
  // form's REQUIRE-TOGETHER guard (student + guardian + relationship).
  it("won't submit with only a student name — the guardian is required too", async () => {
    const { client, mutate } = fakeClient();
    renderInApp(createElement(NewStudent), {
      apis: [[caseloadApiRef, client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    fireEvent.click(screen.getByRole("button", { name: /New student/ }));
    const student = (await screen.findAllByRole("textbox"))[0]!; // only the student name shows initially
    fireEvent.change(student, { target: { value: "Nadia Boulanger" } });
    fireEvent.click(screen.getByRole("button", { name: "Add student" }));
    await new Promise((r) => setTimeout(r, 0));
    expect(mutate).not.toHaveBeenCalled();
  });

  it("doesn't submit an empty form", async () => {
    const { client, mutate } = fakeClient();
    renderInApp(createElement(NewStudent), {
      apis: [[caseloadApiRef, client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    fireEvent.click(screen.getByRole("button", { name: /New student/ }));
    await screen.findAllByRole("textbox"); // dialog open
    fireEvent.click(screen.getByRole("button", { name: "Add student" }));
    await new Promise((r) => setTimeout(r, 0));
    expect(mutate).not.toHaveBeenCalled();
  });
});
