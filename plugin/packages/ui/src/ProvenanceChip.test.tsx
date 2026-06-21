// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { ProvenanceChip } from "./ProvenanceChip.js";

afterEach(() => {
  cleanup();
});

describe("ProvenanceChip", () => {
  it("renders the layer name from the provenance map", () => {
    const provenance = new Map([[".gates[0].severity", "federal"]]);
    render(
      <ProvenanceChip
        path={["gates", 0, "severity"]}
        provenance={provenance}
      />,
    );
    expect(screen.getByText("federal")).toBeTruthy();
  });

  it("renders (unset) when the path is not in the provenance map", () => {
    render(
      <ProvenanceChip path={["missing"]} provenance={new Map()} />,
    );
    expect(screen.getByText("(unset)")).toBeTruthy();
  });

  it("calls onOverride with the current layer when clicked", () => {
    const provenance = new Map([[".x", "district"]]);
    const onOverride = vi.fn();
    render(
      <ProvenanceChip
        path={["x"]}
        provenance={provenance}
        onOverride={onOverride}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onOverride).toHaveBeenCalledWith("district");
  });

  it("calls onOverride with undefined when no layer is set", () => {
    const onOverride = vi.fn();
    render(
      <ProvenanceChip
        path={["x"]}
        provenance={new Map()}
        onOverride={onOverride}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onOverride).toHaveBeenCalledWith(undefined);
  });

  it("includes the label prefix when provided", () => {
    const provenance = new Map([[".x", "federal"]]);
    render(
      <ProvenanceChip
        path={["x"]}
        provenance={provenance}
        label="from"
      />,
    );
    expect(screen.getByText("from: federal")).toBeTruthy();
  });

  it("sets data-* attributes for renderer wiring", () => {
    const provenance = new Map([[".gates[0]", "state"]]);
    render(
      <ProvenanceChip
        path={["gates", 0]}
        provenance={provenance}
      />,
    );
    const btn = screen.getByRole("button");
    expect(btn.getAttribute("data-path")).toBe(".gates[0]");
    expect(btn.getAttribute("data-layer")).toBe("state");
  });
});
