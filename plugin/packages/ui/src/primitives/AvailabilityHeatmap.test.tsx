// @vitest-environment happy-dom
/**
 * Tests for AvailabilityHeatmap motif (#6 from viz-strategy).
 */
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import {
  AvailabilityHeatmap,
  type AvailabilityRow,
  type AvailabilitySlot,
} from "./AvailabilityHeatmap.js";

const SLOTS: readonly AvailabilitySlot[] = [
  { id: "mon-9am", label: "Mon 9am", sublabel: "5/26" },
  { id: "tue-2pm", label: "Tue 2pm", sublabel: "5/27" },
  { id: "wed-10am", label: "Wed 10am", sublabel: "5/28" },
];

const ROWS: readonly AvailabilityRow[] = [
  {
    personId: "cm1",
    displayName: "Casey Liu",
    roleLabel: "case_manager",
    availability: ["available", "soft_conflict", "available"],
  },
  {
    personId: "fam1",
    displayName: "Pat Rivera",
    roleLabel: "family",
    availability: ["available", "available", "hard_conflict"],
  },
  {
    personId: "set1",
    displayName: "Sam Davies",
    roleLabel: "special_ed_teacher",
    availability: ["available", "hard_conflict", "unavailable"],
  },
];

describe("AvailabilityHeatmap", () => {
  it("renders one [data-availability-cell] per (row × slot)", () => {
    const { container } = render(
      <AvailabilityHeatmap slots={SLOTS} rows={ROWS} />,
    );
    expect(container.querySelectorAll("[data-availability-cell]")).toHaveLength(
      3 * 3,
    );
  });

  it("renders empty when no slots or no rows", () => {
    const { container: noRows } = render(
      <AvailabilityHeatmap slots={SLOTS} rows={[]} />,
    );
    expect(noRows.querySelector("[data-availability-heatmap]")).toBeNull();
    const { container: noSlots } = render(
      <AvailabilityHeatmap slots={[]} rows={ROWS} />,
    );
    expect(noSlots.querySelector("[data-availability-heatmap]")).toBeNull();
  });

  it("highlights the slot with the highest available count", () => {
    const { container } = render(
      <AvailabilityHeatmap slots={SLOTS} rows={ROWS} />,
    );
    // Mon 9am has 3/3 available — should be the recommended slot.
    // Tue 2pm has 1/3, Wed 10am has 1/3.
    const altText = container.querySelector("svg")?.getAttribute("aria-label");
    expect(altText).toContain("Mon 9am");
    expect(altText).toContain("3 of 3 available");
  });

  it("computes totals row showing N/M per slot", () => {
    const { container } = render(
      <AvailabilityHeatmap slots={SLOTS} rows={ROWS} />,
    );
    const totals = container.querySelector("[data-availability-totals]")
      ?.textContent;
    expect(totals).toContain("3/3"); // Mon 9am
    expect(totals).toContain("1/3"); // Tue 2pm
  });

  it("includes per-cell <title> for screen-reader exploration", () => {
    const { container } = render(
      <AvailabilityHeatmap slots={SLOTS} rows={ROWS} />,
    );
    const cells = container.querySelectorAll("[data-availability-cell]");
    const cellTitle = cells[0]?.querySelector("title")?.textContent ?? "";
    expect(cellTitle).toContain("Casey Liu");
    expect(cellTitle).toContain("Mon 9am");
    expect(cellTitle).toContain("available");
  });

  it("renders distinct symbols per status (a11y: shape, not color only)", () => {
    const { container } = render(
      <AvailabilityHeatmap slots={SLOTS} rows={ROWS} />,
    );
    const text = container.textContent ?? "";
    // Each status has a distinct glyph (●, ◐, ○, ×); presence proves
    // status is encoded via shape too, not color alone.
    expect(text).toContain("●"); // available
    expect(text).toContain("◐"); // soft_conflict
    expect(text).toContain("○"); // hard_conflict
    expect(text).toContain("×"); // unavailable
  });
});
