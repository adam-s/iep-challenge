import { describe, it, expect, afterEach, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderInApp } from "@keystone/frontend-test-utils";
import { HelloPage } from "./HelloPage.js";
import { helloApiRef, type HelloClient } from "./api.js";
import type { HelloStatus } from "@keystone/plugin-hello-common";

const idle: HelloStatus = { state: "idle", greeting: "Not greeted yet.", hits: 0 };
const greeted: HelloStatus = { state: "greeted", greeting: 'Hi — "x"', hits: 1 };

/** A stub tRPC client with spies — just the procedures HelloPage calls. */
function fakeClient() {
  const status = vi.fn(async () => idle);
  const greet = vi.fn(async () => greeted);
  const reset = vi.fn(async () => idle);
  const client = {
    status: { query: status },
    greet: { mutate: greet },
    reset: { mutate: reset },
    notices: { query: vi.fn(async () => []) },
    postNotice: { mutate: vi.fn(async () => ({})) },
  };
  return { client: client as unknown as HelloClient, status, greet, reset };
}

afterEach(() => cleanup());

describe("HelloPage", () => {
  it("renders the machine state + greeting from the tRPC status query", async () => {
    renderInApp(createElement(HelloPage), {
      apis: [[helloApiRef, fakeClient().client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByTestId("hello-status")).toBeTruthy());
    expect(screen.getByTestId("hello-status").textContent).toMatch(/machine state:\s*idle/);
    expect(screen.getByText("Not greeted yet.")).toBeTruthy();
  });

  it("renders the frontend banner from configApiRef, and omits it when absent", async () => {
    const withBanner = renderInApp(createElement(HelloPage), {
      apis: [[helloApiRef, fakeClient().client]],
      principal: { id: "casey", kind: "case_manager" },
      config: { hello: { banner: "Welcome to Keystone" } },
    });
    await waitFor(() => expect(screen.getByTestId("hello-status")).toBeTruthy());
    expect(screen.getByTestId("hello-banner").textContent).toBe("Welcome to Keystone");
    withBanner.unmount();

    // No config → no banner element.
    renderInApp(createElement(HelloPage), {
      apis: [[helloApiRef, fakeClient().client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByTestId("hello-status")).toBeTruthy());
    expect(screen.queryByTestId("hello-banner")).toBeNull();
  });

  it("affords greeting for staff (button enabled, no deny notice)", async () => {
    renderInApp(createElement(HelloPage), {
      apis: [[helloApiRef, fakeClient().client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    await waitFor(() => expect(screen.getByTestId("hello-status")).toBeTruthy());
    expect(screen.queryByTestId("affordance-deny")).toBeNull();
    expect((screen.getByRole("button", { name: "Greet" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("denies greeting for family — the isomorphic affordance (button disabled + notice)", async () => {
    renderInApp(createElement(HelloPage), {
      apis: [[helloApiRef, fakeClient().client]],
      principal: { id: "pat", kind: "family" },
    });
    await waitFor(() => expect(screen.getByTestId("hello-status")).toBeTruthy());
    expect(screen.getByTestId("affordance-deny")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Greet" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("clicking Greet fires the mutation and re-queries status (React Query invalidate)", async () => {
    const fake = fakeClient();
    renderInApp(createElement(HelloPage), {
      apis: [[helloApiRef, fake.client]],
      principal: { id: "casey", kind: "case_manager" },
    });
    // Wait until status has loaded so the button is enabled (state === "idle").
    await waitFor(() =>
      expect((screen.getByRole("button", { name: "Greet" }) as HTMLButtonElement).disabled).toBe(false),
    );
    const before = fake.status.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Greet" }));
    await waitFor(() => expect(fake.greet).toHaveBeenCalledTimes(1));
    // onSuccess invalidates the status query → it refetches.
    await waitFor(() => expect(fake.status.mock.calls.length).toBeGreaterThan(before));
  });
});
