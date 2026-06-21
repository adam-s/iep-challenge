// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { SectionHeader } from "./SectionHeader.js";
import { SummaryStat } from "./SummaryStat.js";
import { MetaList } from "./MetaList.js";
import { PersonRow } from "./PersonRow.js";

afterEach(cleanup);

describe("SectionHeader", () => {
  it("renders the label inside an h3", () => {
    const { container } = render(<SectionHeader label="People" />);
    const h3 = container.querySelector("h3");
    expect(h3?.textContent).toContain("People");
    expect(h3?.className).toContain("uppercase");
  });

  it("renders an optional count", () => {
    const { container } = render(<SectionHeader label="People" count={3} />);
    const count = container.querySelector("[data-section-header-count]");
    expect(count?.textContent).toBe("3");
  });

  it("hides the count when undefined", () => {
    const { container } = render(<SectionHeader label="People" />);
    expect(container.querySelector("[data-section-header-count]")).toBeNull();
  });

  it("renders the optional action slot", () => {
    const { getByText } = render(
      <SectionHeader label="People" action={<a href="#">See all →</a>} />,
    );
    expect(getByText("See all →")).toBeDefined();
  });
});

describe("SummaryStat", () => {
  it("renders label + value inline", () => {
    const { getByText, container } = render(
      <SummaryStat label="Attended" value="4 of 4" />,
    );
    expect(getByText("Attended")).toBeDefined();
    expect(getByText("4 of 4")).toBeDefined();
    expect(container.querySelector("[data-stat-tone]")?.getAttribute(
      "data-stat-tone",
    )).toBe("neutral");
  });

  it("renders the tone attribute for accent / danger", () => {
    const { container, rerender } = render(
      <SummaryStat label="Overdue" value="3" tone="danger" />,
    );
    expect(container.querySelector("[data-stat-tone]")?.getAttribute(
      "data-stat-tone",
    )).toBe("danger");
    rerender(<SummaryStat label="Next" value="Convene" tone="accent" />);
    expect(container.querySelector("[data-stat-tone]")?.getAttribute(
      "data-stat-tone",
    )).toBe("accent");
  });

  it("supports the stacked layout for dashboard KPIs", () => {
    const { container } = render(
      <SummaryStat
        label="Active meetings"
        value="12"
        hint="across 5 case managers"
        layout="stacked"
      />,
    );
    // Stacked variant uses flex-col rather than the inline layout's
    // flex/items-baseline/justify-between.
    const root = container.querySelector("[data-summary-stat]");
    expect(root?.className).toContain("flex-col");
  });
});

describe("MetaList", () => {
  it("joins string items with the default separator", () => {
    const { container } = render(
      <MetaList items={["Grade 8", "Spanish", "FIE Dec 28, 2024"]} />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("Grade 8");
    expect(text).toContain("Spanish");
    expect(text).toContain("FIE Dec 28, 2024");
    expect(text).toContain(" · "); // default separator
  });

  it("renders { label, value } items as 'label: value'", () => {
    const { container } = render(
      <MetaList
        items={[
          { label: "Sent", value: "May 18" },
          { label: "Acknowledged", value: "May 19" },
        ]}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("Sent:");
    expect(text).toContain("May 18");
    expect(text).toContain("Acknowledged:");
    expect(text).toContain("May 19");
  });

  it("filters out empty values so callers can ?? chain", () => {
    const { container } = render(
      <MetaList items={["Grade 8", "", "Spanish"]} />,
    );
    const items = container.querySelectorAll("[data-meta-item]");
    expect(items.length).toBe(2);
  });

  it("honors a custom separator", () => {
    const { container } = render(
      <MetaList items={["a", "b", "c"]} separator=" | " />,
    );
    expect(container.textContent).toContain(" | ");
  });
});

describe("PersonRow", () => {
  const casey = { id: "cm1", displayName: "Casey Liu", role: "Case manager" };

  it("renders the person's name + role + initials", () => {
    const { container, getByText } = render(<PersonRow person={casey} />);
    expect(getByText("Casey Liu")).toBeDefined();
    expect(getByText("Case manager")).toBeDefined();
    expect(container.textContent).toContain("CL");
  });

  it("omits the role chip when role is undefined or null", () => {
    const { container, rerender } = render(
      <PersonRow person={{ id: "x", displayName: "X" }} />,
    );
    expect(container.querySelector("[data-personrow-secondary]")).toBeNull();
    rerender(
      <PersonRow person={{ id: "y", displayName: "Y", role: null }} />,
    );
    expect(container.querySelector("[data-personrow-secondary]")).toBeNull();
  });

  it("renders leading + trailing + body slots when provided", () => {
    const { container, getByText } = render(
      <PersonRow
        person={casey}
        leading={<span data-testid="dot" />}
        trailing="May 23"
        body={<p>Body content</p>}
      />,
    );
    expect(container.querySelector('[data-testid="dot"]')).toBeDefined();
    expect(getByText("May 23")).toBeDefined();
    expect(getByText("Body content")).toBeDefined();
  });

  it("renders as <a> when href is provided", () => {
    const { container } = render(
      <PersonRow person={casey} href="/people/cm1" />,
    );
    const anchor = container.querySelector('a[href="/people/cm1"]');
    expect(anchor).toBeDefined();
  });

  it("renders as <button> when onClick is provided", () => {
    const { container } = render(
      <PersonRow person={casey} onClick={() => undefined} />,
    );
    const button = container.querySelector("button");
    expect(button).toBeDefined();
    expect(button?.getAttribute("type")).toBe("button");
  });

  it("renders as <div> by default, <li> when as='li'", () => {
    const { container, rerender } = render(<PersonRow person={casey} />);
    expect(container.querySelector("div[data-person-row]")).toBeDefined();
    rerender(<PersonRow person={casey} as="li" />);
    expect(container.querySelector("li[data-person-row]")).toBeDefined();
  });

  it("exposes variant + density via data attributes for diagnostics", () => {
    const { container } = render(
      <PersonRow person={casey} variant="card" density="compact" />,
    );
    const root = container.querySelector("[data-person-row]");
    expect(root?.getAttribute("data-personrow-variant")).toBe("card");
    expect(root?.getAttribute("data-personrow-density")).toBe("compact");
  });
});
