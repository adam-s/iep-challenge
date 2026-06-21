// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PersonaGate } from "./PersonaGate.js";

afterEach(() => {
  cleanup();
});

const admin = { id: "adm1", kind: "administrator", displayName: "Avery" };
const cm = { id: "cm1", kind: "case_manager", displayName: "Casey" };

describe("PersonaGate", () => {
  it("renders children when persona.kind === requires", () => {
    render(
      <PersonaGate persona={admin} requires="administrator" title="Staff">
        {(p) => <div>HELLO {p.displayName}</div>}
      </PersonaGate>,
    );
    expect(screen.getByText("HELLO Avery")).toBeTruthy();
  });

  it("renders the sign-in gate card when persona is null", () => {
    render(
      <PersonaGate persona={null} requires="administrator" title="Staff">
        {() => <div>SHOULD NOT RENDER</div>}
      </PersonaGate>,
    );
    expect(screen.queryByText("SHOULD NOT RENDER")).toBeNull();
    expect(screen.getByText(/Sign in/i)).toBeTruthy();
    expect(screen.getByText("ADMINISTRATOR")).toBeTruthy();
  });

  it("renders the wrong-persona gate when kind mismatches", () => {
    render(
      <PersonaGate persona={cm} requires="administrator" title="Staff">
        {() => <div>SHOULD NOT RENDER</div>}
      </PersonaGate>,
    );
    expect(screen.queryByText("SHOULD NOT RENDER")).toBeNull();
    expect(screen.getByText("Casey")).toBeTruthy();
    expect(screen.getByText("case_manager")).toBeTruthy();
    expect(screen.getByText(/administrator-only/i)).toBeTruthy();
  });

  it("uses surfaceDescription in the wrong-persona body when provided", () => {
    render(
      <PersonaGate
        persona={cm}
        requires="administrator"
        title="Staff"
        surfaceDescription="The IEP roster is here."
      >
        {() => null}
      </PersonaGate>,
    );
    expect(screen.getByText(/The IEP roster is here\./)).toBeTruthy();
  });
});
