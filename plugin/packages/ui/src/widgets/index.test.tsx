// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";

// @testing-library auto-registers afterEach(cleanup) only when vitest
// globals: true. Our root config keeps globals: false, so we register
// cleanup explicitly here.
afterEach(() => {
  cleanup();
});
import { c } from "@plugin/core";
import {
  BooleanWidget,
  EnumWidget,
  KeyedListWidget,
  NumberWidget,
  StringWidget,
  defaultWidgets,
} from "./index.js";

describe("StringWidget", () => {
  it("renders an input with the current value", () => {
    const desc = c.string().label("Name").describe();
    render(<StringWidget value="hello" onChange={() => {}} descriptor={desc} />);
    const input = screen.getByLabelText("Name") as HTMLInputElement;
    expect(input.value).toBe("hello");
  });

  it("emits onChange on input", () => {
    const desc = c.string().label("Name").describe();
    const onChange = vi.fn();
    render(<StringWidget value="" onChange={onChange} descriptor={desc} />);
    const input = screen.getByLabelText("Name") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "new" } });
    expect(onChange).toHaveBeenCalledWith("new");
  });

  it("renders a textarea when descriptor.widget is 'textarea'", () => {
    const desc = c.string().widget("textarea").label("Note").describe();
    render(<StringWidget value="" onChange={() => {}} descriptor={desc} />);
    const el = screen.getByLabelText("Note") as HTMLTextAreaElement;
    expect(el.tagName.toLowerCase()).toBe("textarea");
  });
});

describe("NumberWidget", () => {
  it("renders a number input + parses to number on change", () => {
    const desc = c.number().label("Count").describe();
    const onChange = vi.fn();
    render(<NumberWidget value={5} onChange={onChange} descriptor={desc} />);
    const input = screen.getByLabelText("Count") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "42" } });
    expect(onChange).toHaveBeenCalledWith(42);
  });

  it("emits undefined when the input is cleared", () => {
    const desc = c.number().label("Count").describe();
    const onChange = vi.fn();
    render(<NumberWidget value={1} onChange={onChange} descriptor={desc} />);
    fireEvent.change(screen.getByLabelText("Count"), {
      target: { value: "" },
    });
    expect(onChange).toHaveBeenCalledWith(undefined);
  });
});

describe("BooleanWidget", () => {
  it("renders a checkbox reflecting value + emits on toggle", () => {
    const desc = c.boolean().label("Enabled").describe();
    const onChange = vi.fn();
    render(
      <BooleanWidget value={false} onChange={onChange} descriptor={desc} />,
    );
    const cb = screen.getByLabelText("Enabled") as HTMLInputElement;
    expect(cb.checked).toBe(false);
    fireEvent.click(cb);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe("EnumWidget", () => {
  it("renders a select with the enum options", () => {
    const desc = c.enum(["block", "warn", "off"]).label("Severity").describe();
    render(<EnumWidget value="warn" onChange={() => {}} descriptor={desc} />);
    const select = screen.getByLabelText("Severity") as HTMLSelectElement;
    expect(select.value).toBe("warn");
    expect(Array.from(select.options).map((o) => o.value)).toEqual([
      "block",
      "warn",
      "off",
    ]);
  });

  it("emits onChange when the user picks a new option", () => {
    const desc = c.enum(["a", "b"]).label("Pick").describe();
    const onChange = vi.fn();
    render(<EnumWidget value="a" onChange={onChange} descriptor={desc} />);
    fireEvent.change(screen.getByLabelText("Pick"), {
      target: { value: "b" },
    });
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("KeyedListWidget", () => {
  it("renders the item count + each item's identity", () => {
    const Item = c.object({ id: c.string().identity(), name: c.string() });
    const desc = c.list(Item).merge("keyed").describe();
    render(
      <KeyedListWidget
        value={[
          { id: "a", name: "Alpha" },
          { id: "b", name: "Beta" },
        ]}
        onChange={() => {}}
        descriptor={desc}
      />,
    );
    expect(screen.getByText("2 items")).toBeTruthy();
    expect(screen.getByText("a")).toBeTruthy();
    expect(screen.getByText("b")).toBeTruthy();
  });

  it("handles an undefined value (empty list)", () => {
    const Item = c.object({ id: c.string().identity() });
    const desc = c.list(Item).merge("keyed").describe();
    render(
      <KeyedListWidget value={undefined} onChange={() => {}} descriptor={desc} />,
    );
    expect(screen.getByText("0 items")).toBeTruthy();
  });
});

describe("defaultWidgets registry", () => {
  it("maps each schema kind to its widget", () => {
    expect(defaultWidgets["string"]).toBe(StringWidget);
    expect(defaultWidgets["number"]).toBe(NumberWidget);
    expect(defaultWidgets["boolean"]).toBe(BooleanWidget);
    expect(defaultWidgets["enum"]).toBe(EnumWidget);
    expect(defaultWidgets["list"]).toBe(KeyedListWidget);
  });
});
