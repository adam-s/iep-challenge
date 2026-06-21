// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { ItemRow } from "../primitives/ItemRow.js";
import { KeyValueGrid } from "../primitives/KeyValueGrid.js";
import { SectionStack } from "./SectionStack.js";
import { DetailLayout } from "./DetailLayout.js";
import { ListLayout } from "./ListLayout.js";

afterEach(cleanup);

describe("SectionStack", () => {
  it("emits the section level on a data attribute", () => {
    const { container, rerender } = render(
      <SectionStack level="related">
        <div>a</div>
      </SectionStack>,
    );
    expect(
      container.querySelector("[data-section-stack]")?.getAttribute(
        "data-stack-level",
      ),
    ).toBe("related");
    rerender(
      <SectionStack level="block">
        <div>a</div>
      </SectionStack>,
    );
    expect(
      container.querySelector("[data-section-stack]")?.getAttribute(
        "data-stack-level",
      ),
    ).toBe("block");
  });

  it("defaults to level='section' when none is passed", () => {
    const { container } = render(
      <SectionStack>
        <div>a</div>
      </SectionStack>,
    );
    expect(
      container.querySelector("[data-section-stack]")?.getAttribute(
        "data-stack-level",
      ),
    ).toBe("section");
  });

  it("renders as the requested tag via `as`", () => {
    const { container } = render(
      <SectionStack as="section">
        <div>a</div>
      </SectionStack>,
    );
    expect(container.querySelector("section")).toBeDefined();
  });
});

describe("ItemRow", () => {
  it("renders primary + secondary text", () => {
    const { getByText } = render(
      <ItemRow primary="Meeting on May 24" secondary="Convene · 4 invited" />,
    );
    expect(getByText("Meeting on May 24")).toBeDefined();
    expect(getByText("Convene · 4 invited")).toBeDefined();
  });

  it("renders leading + trailing + body slots when provided", () => {
    const { container, getByText } = render(
      <ItemRow
        primary="Title"
        leading={<span data-testid="icon" />}
        trailing="May 23"
        body={<p>Body</p>}
      />,
    );
    expect(container.querySelector('[data-testid="icon"]')).toBeDefined();
    expect(getByText("May 23")).toBeDefined();
    expect(getByText("Body")).toBeDefined();
  });

  it("renders as <a> when href, <button> when onClick, <div>/<li> otherwise", () => {
    const { container, rerender } = render(<ItemRow primary="x" />);
    expect(container.querySelector("div[data-item-row]")).toBeDefined();
    rerender(<ItemRow primary="x" href="/x" />);
    expect(container.querySelector('a[href="/x"]')).toBeDefined();
    rerender(<ItemRow primary="x" onClick={() => undefined} />);
    expect(container.querySelector("button[type='button']")).toBeDefined();
    rerender(<ItemRow primary="x" as="li" />);
    expect(container.querySelector("li[data-item-row]")).toBeDefined();
  });

  it("exposes variant + density via data attributes", () => {
    const { container } = render(
      <ItemRow primary="x" variant="card" density="compact" />,
    );
    const row = container.querySelector("[data-item-row]");
    expect(row?.getAttribute("data-itemrow-variant")).toBe("card");
    expect(row?.getAttribute("data-itemrow-density")).toBe("compact");
  });
});

describe("KeyValueGrid", () => {
  it("renders dl/dt/dd structure with the rows it's given", () => {
    const { container, getByText } = render(
      <KeyValueGrid
        rows={[
          { label: "Grade", value: "8" },
          { label: "Home language", value: "Spanish" },
        ]}
      />,
    );
    expect(container.querySelector("dl[data-key-value-grid]")).toBeDefined();
    expect(container.querySelectorAll("dt").length).toBe(2);
    expect(container.querySelectorAll("dd").length).toBe(2);
    expect(getByText("Grade")).toBeDefined();
    expect(getByText("Spanish")).toBeDefined();
  });

  it("emits a data-columns attribute matching the prop", () => {
    const { container, rerender } = render(
      <KeyValueGrid rows={[{ label: "x", value: "y" }]} columns={1} />,
    );
    expect(
      container.querySelector("[data-key-value-grid]")?.getAttribute(
        "data-columns",
      ),
    ).toBe("1");
    rerender(<KeyValueGrid rows={[{ label: "x", value: "y" }]} columns={2} />);
    expect(
      container.querySelector("[data-key-value-grid]")?.getAttribute(
        "data-columns",
      ),
    ).toBe("2");
  });
});

describe("DetailLayout", () => {
  it("renders header, body, optional footer", () => {
    const { container, getByText } = render(
      <DetailLayout
        header={<h1>Title</h1>}
        footer={<button type="button">Save</button>}
      >
        <p>Body content</p>
      </DetailLayout>,
    );
    expect(container.querySelector("[data-detail-layout]")).toBeDefined();
    expect(getByText("Title")).toBeDefined();
    expect(getByText("Body content")).toBeDefined();
    expect(getByText("Save")).toBeDefined();
  });

  it("omits the footer DOM when not provided", () => {
    const { container } = render(
      <DetailLayout header={<h1>x</h1>}>body</DetailLayout>,
    );
    expect(container.querySelector("[data-detail-footer]")).toBeNull();
  });

  it("exposes the padding mode via data attribute", () => {
    const { container } = render(
      <DetailLayout header={<h1>x</h1>} padding="drawer">
        body
      </DetailLayout>,
    );
    expect(
      container.querySelector("[data-detail-layout]")?.getAttribute(
        "data-detail-padding",
      ),
    ).toBe("drawer");
  });
});

describe("ListLayout", () => {
  it("renders header, toolbar, body", () => {
    const { container, getByText } = render(
      <ListLayout
        header={<h1>Students</h1>}
        toolbar={<span>View toggle</span>}
      >
        <ul>
          <li>Student 1</li>
        </ul>
      </ListLayout>,
    );
    expect(container.querySelector("[data-list-layout]")).toBeDefined();
    expect(getByText("Students")).toBeDefined();
    expect(getByText("View toggle")).toBeDefined();
    expect(getByText("Student 1")).toBeDefined();
  });

  it("renders `empty` instead of children when provided", () => {
    const { container, getByText } = render(
      <ListLayout
        header={<h1>Students</h1>}
        empty={<p data-testid="empty">No students yet</p>}
      >
        <p>Should NOT render</p>
      </ListLayout>,
    );
    expect(container.querySelector('[data-testid="empty"]')).toBeDefined();
    expect(getByText("No students yet")).toBeDefined();
    // The children prop was overridden.
    expect(container.textContent).not.toContain("Should NOT render");
  });

  it("omits the toolbar DOM when not provided", () => {
    const { container } = render(
      <ListLayout header={<h1>x</h1>}>body</ListLayout>,
    );
    expect(container.querySelector("[data-list-toolbar]")).toBeNull();
  });
});
