// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { ApiRegistry, identityApiRef, type Persona } from "@plugin/core";
import { ApiProvider, useApi } from "./useApi.js";

function makeRegistry(): ApiRegistry {
  const r = new ApiRegistry();
  const persona: Persona = {
    id: "p_alice",
    displayName: "Alice",
    kind: "special_ed_teacher",
  };
  r.register(identityApiRef, {
    async getActivePersona() {
      return persona;
    },
    async listAvailablePersonas() {
      return [persona];
    },
  });
  return r;
}

function PersonaSlot(): React.ReactElement {
  const identity = useApi(identityApiRef);
  // Async accessor; for the test we synchronously check the function
  // exists on the resolved api.
  return <div data-testid="ok">{typeof identity.getActivePersona}</div>;
}

describe("useApi + ApiProvider (D-0039 §3)", () => {
  it("resolves a ref through ApiProvider", () => {
    const apis = makeRegistry();
    const { getByTestId } = render(
      <ApiProvider apis={apis}>
        <PersonaSlot />
      </ApiProvider>,
    );
    expect(getByTestId("ok").textContent).toBe("function");
  });

  it("throws when called without an ApiProvider in the tree", () => {
    // Suppress React's console.error noise for the expected throw.
    const errSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    try {
      expect(() => render(<PersonaSlot />)).toThrow(/no <ApiProvider>/);
    } finally {
      errSpy.mockRestore();
    }
  });
});

import { vi } from "vitest";
