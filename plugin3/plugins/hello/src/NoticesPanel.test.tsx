/**
 * NoticesPanel — the cross-role affordance on the shared board: staff get a post
 * box, family/parent get a read-only notice (the same policy the server
 * enforces). Realtime is stubbed inert by the harness; the live-propagation
 * proof is the Playwright two-tab E2E.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderInApp } from "@keystone/frontend-test-utils";
import { NoticesPanel } from "./NoticesPanel.js";
import { helloApiRef, type HelloClient } from "./api.js";
import type { Notice } from "@keystone/plugin-hello-common";

const seeded: Notice[] = [{ id: 1, authorId: "casey", text: "Conference moved to Friday", at: "t" }];

function fakeClient() {
  const postNotice = vi.fn(async () => seeded[0]);
  const client = {
    status: { query: vi.fn() },
    greet: { mutate: vi.fn() },
    reset: { mutate: vi.fn() },
    notices: { query: vi.fn(async () => seeded) },
    postNotice: { mutate: postNotice },
  };
  return { client: client as unknown as HelloClient, postNotice };
}

const staff = { id: "casey", kind: "case_manager" };
const parent = { id: "pat", kind: "family" };

afterEach(() => cleanup());

describe("NoticesPanel", () => {
  it("shows the shared notices to everyone (a parent reads what staff posted)", async () => {
    renderInApp(<NoticesPanel />, { apis: [[helloApiRef, fakeClient().client]], principal: parent });
    await waitFor(() => expect(screen.getByTestId("notice")).toBeTruthy());
    expect(screen.getByTestId("notice").textContent).toContain("Conference moved to Friday");
  });

  it("staff get the post box; a parent gets a read-only notice (isomorphic affordance)", async () => {
    const staffView = renderInApp(<NoticesPanel />, { apis: [[helloApiRef, fakeClient().client]], principal: staff });
    await waitFor(() => expect(screen.getByLabelText("notice")).toBeTruthy());
    expect(screen.queryByTestId("notices-readonly")).toBeNull();
    staffView.unmount();

    renderInApp(<NoticesPanel />, { apis: [[helloApiRef, fakeClient().client]], principal: parent });
    await waitFor(() => expect(screen.getByTestId("notices-readonly")).toBeTruthy());
    expect(screen.queryByLabelText("notice")).toBeNull(); // no post box for family
  });

  it("posting (staff) fires the mutation with the typed text", async () => {
    const fake = fakeClient();
    renderInApp(<NoticesPanel />, { apis: [[helloApiRef, fake.client]], principal: staff });
    await waitFor(() => expect(screen.getByLabelText("notice")).toBeTruthy());
    fireEvent.change(screen.getByLabelText("notice"), { target: { value: "New notice" } });
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(fake.postNotice).toHaveBeenCalledWith({ text: "New notice" }));
  });
});
