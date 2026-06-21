// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Badge } from "./Badge.js";

afterEach(() => {
  cleanup();
});

describe("Badge primitive", () => {
  it("renders children", () => {
    render(<Badge>Hello</Badge>);
    expect(screen.getByText("Hello")).toBeTruthy();
  });

  it("defaults to muted variant + md size", () => {
    render(<Badge>x</Badge>);
    const el = screen.getByText("x") as HTMLSpanElement;
    expect(el.style.background).toContain("--ui-canvas-soft-2");
    expect(el.className).toContain("text-label");
  });

  it("variant=accent uses --ui-accent-soft", () => {
    render(<Badge variant="accent">x</Badge>);
    const el = screen.getByText("x") as HTMLSpanElement;
    expect(el.style.background).toContain("--ui-accent-soft");
    expect(el.style.color).toContain("--ui-accent-strong");
  });

  it("variant=good uses success tokens", () => {
    render(<Badge variant="good">x</Badge>);
    const el = screen.getByText("x") as HTMLSpanElement;
    expect(el.style.background).toContain("--ui-success-soft");
    expect(el.style.color).toContain("--ui-success");
  });

  it("variant=warn uses warn tokens", () => {
    render(<Badge variant="warn">x</Badge>);
    const el = screen.getByText("x") as HTMLSpanElement;
    expect(el.style.background).toContain("--ui-warn-soft");
    expect(el.style.color).toContain("--ui-warn");
  });

  it("variant=danger uses danger tokens", () => {
    render(<Badge variant="danger">x</Badge>);
    const el = screen.getByText("x") as HTMLSpanElement;
    expect(el.style.background).toContain("--ui-danger-soft");
  });

  it("size=xs uses tighter padding + smaller font + no border class", () => {
    render(<Badge size="xs">9</Badge>);
    const el = screen.getByText("9") as HTMLSpanElement;
    expect(el.className).toContain("text-label");
    expect(el.className).toContain("px-1.5");
    expect(el.className).not.toContain("border");
  });

  it("size=md includes border", () => {
    render(<Badge>x</Badge>);
    const el = screen.getByText("x") as HTMLSpanElement;
    expect(el.className).toContain("border");
  });

  it("passes className through alongside its size classes", () => {
    render(<Badge className="ml-2">x</Badge>);
    const el = screen.getByText("x") as HTMLSpanElement;
    expect(el.className).toContain("ml-2");
    // Iter 77 step 2: rounded-full Tailwind class moved to inline
    // style { borderRadius: var(--ui-radius-pill) } so the radius
    // can be tokenized alongside the rest of the chrome.
    expect(el.style.borderRadius).toContain("var(--ui-radius-pill)");
  });

  it("passes through extra props (e.g., data-attributes)", () => {
    render(<Badge data-status="draft">x</Badge>);
    expect(
      screen.getByText("x").getAttribute("data-status"),
    ).toBe("draft");
  });
});
