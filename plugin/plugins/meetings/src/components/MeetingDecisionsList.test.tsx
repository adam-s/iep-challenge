// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { MeetingDecisionsList } from "./MeetingDecisionsList.js";

const displayNameOf = (id: string): string =>
  ({
    cm1: "Casey Liu",
    set1: "Sam Davies",
    fam1: "Pat Rivera",
  })[id] ?? id;

describe("MeetingDecisionsList", () => {
  it("renders one row per decision in chronological order (caller-sorted)", () => {
    const { container } = render(
      <MeetingDecisionsList
        displayNameOf={displayNameOf}
        decisions={[
          {
            id: "d1",
            meetingId: "m1",
            authorPersonId: "cm1",
            body: "We agreed to add 30 min/wk of OT.",
            topic: "proposed action",
            createdAt: "2026-05-22T14:00:00Z",
            updatedAt: null,
          },
          {
            id: "d2",
            meetingId: "m1",
            authorPersonId: "fam1",
            body: "I want to revisit reading goals in November.",
            topic: null,
            createdAt: "2026-05-22T14:10:00Z",
            updatedAt: null,
          },
        ]}
      />,
    );
    const rows = container.querySelectorAll("[data-decision-row]");
    expect(rows).toHaveLength(2);
    expect(rows[0]?.getAttribute("data-decision-id")).toBe("d1");
    expect(rows[1]?.getAttribute("data-decision-id")).toBe("d2");
  });

  it("renders empty state with default hint when no decisions", () => {
    const { container } = render(
      <MeetingDecisionsList displayNameOf={displayNameOf} decisions={[]} />,
    );
    expect(container.querySelector("[data-decisions-empty]")).not.toBeNull();
    expect(container.textContent).toContain("No decisions captured yet");
  });

  it("renders the optional topic chip when present, omits when null", () => {
    const { container } = render(
      <MeetingDecisionsList
        displayNameOf={displayNameOf}
        decisions={[
          {
            id: "d1",
            meetingId: "m1",
            authorPersonId: "cm1",
            body: "With topic",
            topic: "explanation",
            createdAt: "2026-05-22T14:00:00Z",
            updatedAt: null,
          },
          {
            id: "d2",
            meetingId: "m1",
            authorPersonId: "set1",
            body: "Without topic",
            topic: null,
            createdAt: "2026-05-22T14:01:00Z",
            updatedAt: null,
          },
        ]}
      />,
    );
    const chips = container.querySelectorAll("[data-decision-topic]");
    expect(chips).toHaveLength(1);
    expect(chips[0]?.textContent).toBe("explanation");
  });

  it("resolves authorPersonId through the provided displayNameOf", () => {
    const { container } = render(
      <MeetingDecisionsList
        displayNameOf={displayNameOf}
        decisions={[
          {
            id: "d1",
            meetingId: "m1",
            authorPersonId: "cm1",
            body: "test",
            topic: null,
            createdAt: "2026-05-22T14:00:00Z",
            updatedAt: null,
          },
        ]}
      />,
    );
    expect(container.textContent).toContain("Casey Liu");
  });
});
