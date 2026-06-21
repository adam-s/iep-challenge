// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { c, type Op } from "@plugin/core";
import { describeForm } from "./describeForm.js";
import { FormRenderer } from "./FormRenderer.js";

afterEach(() => {
  cleanup();
});

describe("FormRenderer — leaves emit set ops with the right path", () => {
  it("string leaf at root emits a set op", () => {
    const schema = c.object({ name: c.string().label("Name") });
    const desc = describeForm(schema);
    const ops: Op[] = [];
    render(
      <FormRenderer
        descriptor={desc}
        value={{ name: "old" }}
        layer="L"
        onOp={(op) => ops.push(op)}
      />,
    );
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "new" },
    });
    expect(ops).toEqual([
      { op: "set", layer: "L", path: ["name"], value: "new" },
    ]);
  });

  it("nested string emits the correct nested path", () => {
    const schema = c.object({
      identity: c.object({ name: c.string().label("Name") }),
    });
    const ops: Op[] = [];
    render(
      <FormRenderer
        descriptor={describeForm(schema)}
        value={{ identity: { name: "first" } }}
        layer="district"
        onOp={(op) => ops.push(op)}
      />,
    );
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "second" },
    });
    expect(ops[0]).toEqual({
      op: "set",
      layer: "district",
      path: ["identity", "name"],
      value: "second",
    });
  });

  it("enum field emits a set op with the chosen value", () => {
    const schema = c.object({
      severity: c
        .enum(["block", "warn", "off"])
        .label("Severity")
        .default("block"),
    });
    const ops: Op[] = [];
    render(
      <FormRenderer
        descriptor={describeForm(schema)}
        value={{ severity: "block" }}
        layer="L"
        onOp={(op) => ops.push(op)}
      />,
    );
    fireEvent.change(screen.getByLabelText("Severity"), {
      target: { value: "warn" },
    });
    expect(ops[0]).toEqual({
      op: "set",
      layer: "L",
      path: ["severity"],
      value: "warn",
    });
  });

  it("number and boolean leaves emit correctly", () => {
    const schema = c.object({
      count: c.number().label("Count"),
      enabled: c.boolean().label("Enabled"),
    });
    const ops: Op[] = [];
    render(
      <FormRenderer
        descriptor={describeForm(schema)}
        value={{ count: 1, enabled: false }}
        layer="L"
        onOp={(op) => ops.push(op)}
      />,
    );
    fireEvent.change(screen.getByLabelText("Count"), {
      target: { value: "5" },
    });
    fireEvent.click(screen.getByLabelText("Enabled"));
    expect(ops).toEqual([
      { op: "set", layer: "L", path: ["count"], value: 5 },
      { op: "set", layer: "L", path: ["enabled"], value: true },
    ]);
  });
});

describe("FormRenderer — structure", () => {
  it("renders a fieldset per object level with the descriptor's label", () => {
    const schema = c
      .object({
        district: c
          .object({ name: c.string() })
          .label("District identity"),
      })
      .label("Configuration");
    render(
      <FormRenderer
        descriptor={describeForm(schema)}
        value={{ district: { name: "test" } }}
        layer="L"
        onOp={vi.fn()}
      />,
    );
    expect(screen.getByText("Configuration")).toBeTruthy();
    expect(screen.getByText("District identity")).toBeTruthy();
  });

  it("falls back gracefully when a kind has no registered widget", () => {
    // Synthesize a fake descriptor with an unknown kind.
    const desc = {
      kind: "unknown-kind",
    } as unknown as Parameters<typeof FormRenderer>[0]["descriptor"];
    render(
      <FormRenderer
        descriptor={desc}
        value={undefined}
        layer="L"
        onOp={vi.fn()}
      />,
    );
    expect(screen.getByText(/no widget registered/i)).toBeTruthy();
  });

  it("custom widget registry overrides defaults", () => {
    const schema = c.object({ name: c.string().label("N") });
    const customString = (): React.ReactElement => (
      <div data-custom="yes">CUSTOM</div>
    );
    render(
      <FormRenderer
        descriptor={describeForm(schema)}
        value={{ name: "x" }}
        layer="L"
        onOp={vi.fn()}
        widgets={{ string: customString }}
      />,
    );
    expect(screen.getByText("CUSTOM")).toBeTruthy();
  });
});
