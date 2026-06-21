import { describe, expect, it } from "vitest";
import {
  ABC_FIELD_DEFINITIONS,
  APP_OVERVIEW,
  GOAL_FOUR_COMPONENTS,
  HIERARCHY_OF_CUEING_LEVELS,
  INTERVAL_METHOD_DEFINITIONS,
  MEASUREMENT_TYPE_DEFINITIONS,
  PROMPT_LEVEL_DEFINITIONS,
} from "./definitions";
import { INTERVAL_METHODS, MEASUREMENT_TYPES, PROMPT_LEVELS } from "./measurement";

describe("definitions module", () => {
  it("has a definition for every PromptLevel value", () => {
    for (const level of PROMPT_LEVELS) {
      expect(PROMPT_LEVEL_DEFINITIONS[level]).toBeDefined();
      expect(PROMPT_LEVEL_DEFINITIONS[level].term).toBeTruthy();
      expect(PROMPT_LEVEL_DEFINITIONS[level].short).toBeTruthy();
      expect(PROMPT_LEVEL_DEFINITIONS[level].long).toBeTruthy();
    }
  });

  it("has a definition for every MeasurementType value", () => {
    for (const t of MEASUREMENT_TYPES) {
      expect(MEASUREMENT_TYPE_DEFINITIONS[t]).toBeDefined();
      expect(MEASUREMENT_TYPE_DEFINITIONS[t].term).toBeTruthy();
    }
  });

  it("has a definition for every IntervalMethod value", () => {
    for (const m of INTERVAL_METHODS) {
      expect(INTERVAL_METHOD_DEFINITIONS[m]).toBeDefined();
      expect(INTERVAL_METHOD_DEFINITIONS[m].term).toBeTruthy();
    }
  });

  it("ships the full Texas Hierarchy of Cueing and Prompting (6 cueing + 6 prompting)", () => {
    expect(HIERARCHY_OF_CUEING_LEVELS).toHaveLength(12);
    for (const def of HIERARCHY_OF_CUEING_LEVELS) {
      expect(def.term).toBeTruthy();
      expect(def.citation.url).toMatch(/Hierarchy-of-Cueing-and-Prompting/);
    }
  });

  it("ships the four critical components of a measurable annual goal", () => {
    expect(GOAL_FOUR_COMPONENTS).toHaveLength(4);
    const terms = GOAL_FOUR_COMPONENTS.map((d) => d.term);
    expect(terms).toEqual([
      "Timeframe",
      "Conditions",
      "Observable behavior",
      "Criterion",
    ]);
  });

  it("ships ABC field definitions including the load-bearing Effect column", () => {
    expect(ABC_FIELD_DEFINITIONS.antecedent).toBeDefined();
    expect(ABC_FIELD_DEFINITIONS.behavior).toBeDefined();
    expect(ABC_FIELD_DEFINITIONS.consequence).toBeDefined();
    expect(ABC_FIELD_DEFINITIONS.effect).toBeDefined();
    // Verbatim Texas A-B-C form sub-prompts. A paraphrase loses the
    // "follows Texas SPED Support" claim — assert the exact opening phrase.
    expect(ABC_FIELD_DEFINITIONS.antecedent.short).toMatch(
      /^What happened immediately before the interfering behavior/,
    );
    expect(ABC_FIELD_DEFINITIONS.behavior.short).toMatch(
      /^Objectively describe the interfering behavior/,
    );
    expect(ABC_FIELD_DEFINITIONS.consequence.short).toMatch(
      /^What happened immediately after the interfering behavior/,
    );
    expect(ABC_FIELD_DEFINITIONS.effect.short).toMatch(
      /^What effect did the consequence have on the behavior/,
    );
  });

  it("every citation has a non-empty URL and a year", () => {
    const all = [
      APP_OVERVIEW,
      ...Object.values(PROMPT_LEVEL_DEFINITIONS),
      ...Object.values(MEASUREMENT_TYPE_DEFINITIONS),
      ...Object.values(INTERVAL_METHOD_DEFINITIONS),
      ...Object.values(ABC_FIELD_DEFINITIONS),
      ...HIERARCHY_OF_CUEING_LEVELS,
      ...GOAL_FOUR_COMPONENTS,
    ];
    for (const def of all) {
      expect(def.citation.url).toMatch(/^https?:\/\//);
      expect(def.citation.year).toBeTruthy();
      expect(def.citation.source).toBeTruthy();
    }
  });
});
