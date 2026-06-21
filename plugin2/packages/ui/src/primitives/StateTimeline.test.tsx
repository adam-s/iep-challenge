// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { StateTimeline, type TimelineNode } from "./StateTimeline.js";

function R(node: TimelineNode | readonly TimelineNode[]) {
  const nodes = Array.isArray(node) ? node : [node as TimelineNode];
  return render(<StateTimeline nodes={nodes} />);
}

describe("StateTimeline", () => {
  it("renders the title + actor + detail on a row", () => {
    const { getByText, container } = R({
      id: "r1",
      timestamp: "2026-05-20T10:00:00.000Z",
      status: "done",
      title: "IEP proposed",
      actor: "Casey Liu",
      detail: "Case manager opened this IEP",
    });
    expect(getByText("IEP proposed")).toBeTruthy();
    expect(container.textContent).toMatch(/Casey Liu/);
    expect(container.textContent).toMatch(/Case manager opened this IEP/);
    const row = container.querySelector("[data-row-id=\"r1\"]");
    expect(row?.getAttribute("data-status")).toBe("done");
  });

  it("colors the dot by status via data-status", () => {
    const { container } = R([
      {
        id: "past",
        timestamp: "2026-05-01",
        status: "done",
        title: "Past",
      },
      {
        id: "now",
        timestamp: null,
        status: "active",
        title: "Now",
      },
      {
        id: "later",
        timestamp: null,
        status: "future",
        title: "Later",
      },
      {
        id: "done-end",
        timestamp: "2026-05-30",
        status: "terminal",
        title: "Terminal",
      },
      {
        id: "no",
        timestamp: "2026-05-15",
        status: "denied",
        title: "Denied",
      },
    ]);
    expect(
      container.querySelector("[data-row-id=\"past\"] [data-status=\"done\"]"),
    ).toBeTruthy();
    expect(
      container.querySelector("[data-row-id=\"now\"] [data-status=\"active\"]"),
    ).toBeTruthy();
    expect(
      container.querySelector(
        "[data-row-id=\"later\"] [data-status=\"future\"]",
      ),
    ).toBeTruthy();
    expect(
      container.querySelector(
        "[data-row-id=\"done-end\"] [data-status=\"terminal\"]",
      ),
    ).toBeTruthy();
    expect(
      container.querySelector("[data-row-id=\"no\"] [data-status=\"denied\"]"),
    ).toBeTruthy();
  });

  it("renders NOW in the right-aligned slot for active rows with null timestamp", () => {
    const { container } = R({
      id: "r-now",
      timestamp: null,
      status: "active",
      title: "Send notice",
    });
    expect(container.textContent).toMatch(/NOW/);
  });

  it("replaces the timestamp slot with an accent CTA when cta is provided", () => {
    const { getByText, container } = R({
      id: "r-cta",
      timestamp: null,
      status: "active",
      title: "Awaiting your consent",
      cta: { label: "Grant →", href: "/matters/m/workflows/w" },
    });
    expect(getByText("Grant →")).toBeTruthy();
    expect(container.textContent).not.toMatch(/NOW/);
    const link = container.querySelector(
      "[data-row-id=\"r-cta\"] [data-row-link]",
    );
    expect(link?.getAttribute("href")).toBe("/matters/m/workflows/w");
  });

  it("renders nested children with deeper indent attribute", () => {
    const { container } = R({
      id: "parent",
      timestamp: "2026-05-20",
      status: "active",
      title: "Signatures collecting",
      children: [
        {
          id: "child-1",
          timestamp: "2026-05-21",
          status: "done",
          title: "Casey signed",
        },
        {
          id: "child-2",
          timestamp: null,
          status: "future",
          title: "Pat to sign",
        },
      ],
    });
    expect(
      container.querySelector(
        "[data-row-id=\"parent\"][data-indent=\"0\"]",
      ),
    ).toBeTruthy();
    expect(
      container.querySelector(
        "[data-row-id=\"child-1\"][data-indent=\"1\"]",
      ),
    ).toBeTruthy();
    expect(
      container.querySelector(
        "[data-row-id=\"child-2\"][data-indent=\"1\"]",
      ),
    ).toBeTruthy();
  });

  it("renders blocked-by rows with the reason text", () => {
    const { container } = R({
      id: "r-blocked",
      timestamp: null,
      status: "future",
      title: "Testing",
      blockedBy: [{ nodeId: "consent-r", reason: "parent consent" }],
    });
    expect(container.textContent).toMatch(/Blocked by/i);
    expect(container.textContent).toMatch(/parent consent/);
  });

  it("hides the rail for the last leaf row at its level (no dangling tail)", () => {
    const { container } = R([
      {
        id: "first",
        timestamp: "2026-05-01",
        status: "done",
        title: "First",
      },
      {
        id: "last",
        timestamp: "2026-05-02",
        status: "done",
        title: "Last",
      },
    ]);
    const lastRail = container.querySelector(
      "[data-row-id=\"last\"] [data-rail-hidden]",
    );
    expect(lastRail?.getAttribute("data-rail-hidden")).toBe("true");
    const firstRail = container.querySelector(
      "[data-row-id=\"first\"] [data-rail-hidden]",
    );
    expect(firstRail?.getAttribute("data-rail-hidden")).toBe("false");
  });
});
