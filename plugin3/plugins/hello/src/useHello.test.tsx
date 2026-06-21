/**
 * Testing a plugin hook in isolation — the downstream pattern: render a tiny
 * probe component that calls the hook inside `renderInApp` (which stubs the
 * APIs + identity + config), and assert the hook's surface. The page test
 * (HelloPage.test) covers rendering; this covers the hook's contract.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { renderInApp } from "@keystone/frontend-test-utils";
import { useHello } from "./useHello.js";
import { helloApiRef, type HelloClient } from "./api.js";
import type { HelloStatus } from "@keystone/plugin-hello-common";

const idle: HelloStatus = { state: "idle", greeting: "Not greeted yet.", hits: 0 };
function fakeClient(): HelloClient {
  return {
    status: { query: vi.fn(async () => idle) },
    greet: { mutate: vi.fn(async () => idle) },
    reset: { mutate: vi.fn(async () => idle) },
  } as unknown as HelloClient;
}

function Probe() {
  const { canGreet, banner, status } = useHello();
  return (
    <div>
      <span data-testid="can-greet">{String(canGreet)}</span>
      <span data-testid="banner">{banner ?? "(none)"}</span>
      <span data-testid="state">{status.data?.state ?? "loading"}</span>
    </div>
  );
}

afterEach(() => cleanup());

describe("useHello", () => {
  it("affords greeting for staff and surfaces the config banner + status", async () => {
    renderInApp(<Probe />, {
      apis: [[helloApiRef, fakeClient()]],
      principal: { id: "casey", kind: "case_manager" },
      config: { hello: { banner: "Hi" } },
    });
    await waitFor(() => expect(screen.getByTestId("state").textContent).toBe("idle"));
    expect(screen.getByTestId("can-greet").textContent).toBe("true");
    expect(screen.getByTestId("banner").textContent).toBe("Hi");
  });

  it("denies greeting for a family persona — the isomorphic affordance, no banner when unset", async () => {
    renderInApp(<Probe />, {
      apis: [[helloApiRef, fakeClient()]],
      principal: { id: "pat", kind: "family" },
    });
    await waitFor(() => expect(screen.getByTestId("state").textContent).toBe("idle"));
    expect(screen.getByTestId("can-greet").textContent).toBe("false");
    expect(screen.getByTestId("banner").textContent).toBe("(none)");
  });
});
