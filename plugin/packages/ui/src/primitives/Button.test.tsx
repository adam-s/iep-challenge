// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Button } from "./Button.js";

afterEach(() => {
  cleanup();
});

describe("Button primitive", () => {
  it("renders children as button content", () => {
    render(<Button>Click me</Button>);
    expect(screen.getByRole("button", { name: "Click me" })).toBeTruthy();
  });

  it("defaults to type='button' (not submit) so it doesn't accidentally submit forms", () => {
    render(<Button>x</Button>);
    expect(
      screen.getByRole("button", { name: "x" }).getAttribute("type"),
    ).toBe("button");
  });

  it("honors explicit type='submit' for form CTAs", () => {
    render(<Button type="submit">save</Button>);
    expect(
      screen.getByRole("button", { name: "save" }).getAttribute("type"),
    ).toBe("submit");
  });

  it("sets the html disabled attribute when loading", () => {
    render(<Button loading>x</Button>);
    const btn = screen.getByRole("button");
    expect(btn.hasAttribute("disabled")).toBe(true);
  });

  it("renders spinner when loading; hides children", () => {
    render(<Button loading>save</Button>);
    expect(screen.queryByText("save")).toBeNull();
    expect(screen.getByLabelText("loading")).toBeTruthy();
  });

  it("renders children when not loading", () => {
    render(<Button>save</Button>);
    expect(screen.getByText("save")).toBeTruthy();
    expect(screen.queryByLabelText("loading")).toBeNull();
  });

  it("passes className through alongside its size classes", () => {
    render(<Button className="custom">x</Button>);
    const btn = screen.getByRole("button");
    expect(btn.className).toContain("custom");
    expect(btn.className).toContain("rounded-md");
  });

  it("applies size=md by default", () => {
    render(<Button>x</Button>);
    expect(screen.getByRole("button").className).toContain("py-1.5");
  });

  it("applies size=sm when requested", () => {
    render(<Button size="sm">x</Button>);
    expect(screen.getByRole("button").className).toContain("text-xs");
  });

  it("variant=solid uses the accent var", () => {
    render(<Button variant="solid">x</Button>);
    const btn = screen.getByRole("button") as HTMLButtonElement;
    expect(btn.style.background).toContain("--ui-accent");
  });

  it("variant=outline uses canvas-soft background + a 1px border", () => {
    render(<Button variant="outline">x</Button>);
    const btn = screen.getByRole("button") as HTMLButtonElement;
    expect(btn.style.background).toContain("--ui-canvas-soft");
    // happy-dom decomposes the border shorthand into width/style/color;
    // verify presence (color verification is via snapshot).
    expect(btn.style.border).toContain("1px");
  });

  it("disabled flag dims opacity and disables interaction", () => {
    render(<Button disabled>x</Button>);
    const btn = screen.getByRole("button") as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.style.opacity).toBe("0.5");
    expect(btn.style.cursor).toBe("not-allowed");
  });
});
