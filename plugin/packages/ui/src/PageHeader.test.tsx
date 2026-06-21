// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { PageHeader } from "./PageHeader.js";

afterEach(cleanup);

describe("PageHeader", () => {
  it("renders the title (the one required prop)", () => {
    const { container } = render(<PageHeader title="Hello" />);
    expect(container.querySelector("h1")?.textContent).toBe("Hello");
  });

  it("renders eyebrow + description + actions in their slots", () => {
    const { getByText } = render(
      <PageHeader
        eyebrow="TODAY"
        title="Good morning, Casey"
        description="Your caseload."
        actions={<button type="button">Action</button>}
      />,
    );
    expect(getByText("TODAY")).toBeDefined();
    expect(getByText("Good morning, Casey")).toBeDefined();
    expect(getByText("Your caseload.")).toBeDefined();
    expect(getByText("Action")).toBeDefined();
  });

  it("renders breadcrumb above the title when provided (iter 58 slot)", () => {
    const { getByText, container } = render(
      <PageHeader
        breadcrumb={<a href="/students">← Students</a>}
        title="Zara Brooks"
      />,
    );
    const breadcrumb = getByText("← Students");
    const title = container.querySelector("h1");
    expect(breadcrumb).toBeDefined();
    expect(title?.textContent).toBe("Zara Brooks");
    // Breadcrumb's DOM order is before the title.
    expect(
      breadcrumb.compareDocumentPosition(title as Node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("renders leading slot as a column to the left of the title (iter 58 slot)", () => {
    const { container } = render(
      <PageHeader
        leading={<span data-testid="avatar">AV</span>}
        title="Zara Brooks"
      />,
    );
    const avatar = container.querySelector('[data-testid="avatar"]');
    const title = container.querySelector("h1");
    expect(avatar).toBeDefined();
    expect(title).toBeDefined();
    // Avatar's DOM order is before the title.
    expect(
      avatar?.compareDocumentPosition(title as Node) ?? 0 &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("renders chips below the description (iter 58 slot)", () => {
    const { getByText, container } = render(
      <PageHeader
        title="Zara Brooks"
        description="Grade 8"
        chips={
          <>
            <span data-testid="chip-1">Case manager</span>
            <span data-testid="chip-2">Family</span>
          </>
        }
      />,
    );
    expect(getByText("Case manager")).toBeDefined();
    expect(getByText("Family")).toBeDefined();
    // Description renders before chips.
    const desc = getByText("Grade 8");
    const chip = container.querySelector('[data-testid="chip-1"]');
    expect(
      desc.compareDocumentPosition(chip as Node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("backwards-compatible: a caller using only the original props still renders correctly", () => {
    // This is the API every existing caller in the codebase uses.
    // Iter 58 added breadcrumb/leading/chips as additive — none of
    // them should break the old shape.
    const { container, getByText } = render(
      <PageHeader
        eyebrow="MEETINGS"
        title="Meetings"
        description="Your caseload this week."
        actions={<button type="button">New meeting</button>}
      />,
    );
    expect(container.querySelector("h1")?.textContent).toBe("Meetings");
    expect(getByText("MEETINGS")).toBeDefined();
    expect(getByText("Your caseload this week.")).toBeDefined();
    expect(getByText("New meeting")).toBeDefined();
  });
});
