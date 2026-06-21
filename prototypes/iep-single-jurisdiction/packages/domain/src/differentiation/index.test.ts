import { describe, expect, it } from "vitest";
import { differentiate, type IepSupportInput } from "./index";

const SUPPORTS: IepSupportInput[] = [
  {
    id: "sup-1",
    supportType: "accommodation",
    description: "Extended time on assessments (1.5x).",
    settingScope: "assessments",
    frequency: "every assessment",
    conditions: "all assessments more than 20 minutes",
  },
  {
    id: "sup-2",
    supportType: "assistive_technology",
    description: "Text-to-speech for reading-heavy passages.",
    settingScope: "ELA, science",
    frequency: "as needed",
    conditions: null,
  },
];

describe("differentiate", () => {
  it("emits one adaptation per support when given a real lesson", () => {
    const r = differentiate(
      { text: "Today's lesson covers the water cycle with 20 minutes of independent reading and a 15-minute lab writeup." },
      SUPPORTS,
    );
    expect(r.needsMoreContext).toBe(false);
    expect(r.adaptations).toHaveLength(2);
    expect(r.supportCount).toBe(2);
  });

  it("interpolates the support description verbatim", () => {
    const r = differentiate(
      { text: "Today's lesson covers the water cycle with 20 minutes of independent reading." },
      [SUPPORTS[0]],
    );
    const flat = r.adaptations[0].actions.map((a) => a.detail).join(" ");
    expect(flat).toContain("Extended time on assessments (1.5x).");
  });

  it("flags lesson plans that are too short", () => {
    const r = differentiate({ text: "Water cycle." }, SUPPORTS);
    expect(r.needsMoreContext).toBe(true);
    expect(r.adaptations).toEqual([]);
  });

  it("never generates content beyond what the support says", () => {
    const r = differentiate(
      { text: "Today's lesson covers the water cycle with 20 minutes of independent reading and a 15-minute lab writeup." },
      [SUPPORTS[1]],
    );
    // The lesson mentions science. The support's description must
    // still appear unchanged in every action.
    for (const a of r.adaptations[0].actions) {
      expect(a.detail).toContain(
        "Text-to-speech for reading-heavy passages.",
      );
    }
  });

  it("preserves an excerpt of the lesson", () => {
    const r = differentiate(
      {
        text:
          "A long lesson on photosynthesis " +
          "with multiple sections, ".repeat(20),
      },
      SUPPORTS,
    );
    expect(r.lessonSummary.excerpt.endsWith("…")).toBe(true);
    expect(r.lessonSummary.excerpt.length).toBeLessThanOrEqual(280);
  });
});
