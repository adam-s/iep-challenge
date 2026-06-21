// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Card } from "./Card.js";
import { EmptyState } from "./EmptyState.js";

afterEach(() => {
  cleanup();
});

describe("Card primitive", () => {
  it("renders children inside a div by default", () => {
    render(<Card>hello</Card>);
    const el = screen.getByText("hello");
    expect(el.tagName).toBe("DIV");
  });

  it("applies the chrome class + style tokens", () => {
    render(<Card>x</Card>);
    const el = screen.getByText("x") as HTMLElement;
    expect(el.className).toContain("rounded-md");
    expect(el.className).toContain("border");
    expect(el.style.background).toContain("--ui-surface");
    expect(el.style.borderColor).toContain("--ui-hairline");
  });

  it("merges className from the consumer alongside chrome classes", () => {
    render(<Card className="px-4 py-3 flex">x</Card>);
    const el = screen.getByText("x");
    expect(el.className).toContain("rounded-md");
    expect(el.className).toContain("px-4");
    expect(el.className).toContain("flex");
  });

  it("supports as= to render different tags (li, section, article)", () => {
    render(<Card as="li">x</Card>);
    expect(screen.getByText("x").tagName).toBe("LI");
  });

  it("passes through extra props (data-* etc.)", () => {
    render(<Card data-testid="t">x</Card>);
    expect(screen.getByTestId("t")).toBeTruthy();
  });

  it("consumer style overrides Card defaults via merge", () => {
    render(
      <Card style={{ background: "transparent" }}>x</Card>,
    );
    const el = screen.getByText("x") as HTMLElement;
    expect(el.style.background).toBe("transparent");
  });

  it("hoverable adds transition + hover classes", () => {
    render(<Card hoverable>x</Card>);
    const el = screen.getByText("x");
    expect(el.className).toContain("transition-colors");
    expect(el.className).toContain("hover:bg-[var(--ui-canvas-soft)]");
  });

  it("hoverable defaults to false (no hover classes)", () => {
    render(<Card>x</Card>);
    const el = screen.getByText("x");
    expect(el.className).not.toContain("transition-colors");
    expect(el.className).not.toContain("hover:bg");
  });
});

describe("EmptyState primitive", () => {
  it("renders children inside a Card with empty-state padding + subtle text", () => {
    render(<EmptyState>nothing here yet</EmptyState>);
    const el = screen.getByText("nothing here yet") as HTMLElement;
    expect(el.className).toContain("rounded-md");
    expect(el.className).toContain("py-6");
    // iter 80cc.2: color moved from inline style to text-subtle class.
    expect(el.className).toContain("text-subtle");
  });

  it("carries data-empty-state when supplied", () => {
    render(<EmptyState data-empty-state="pwns">none</EmptyState>);
    expect(
      (screen.getByText("none") as HTMLElement).getAttribute(
        "data-empty-state",
      ),
    ).toBe("pwns");
  });
});
