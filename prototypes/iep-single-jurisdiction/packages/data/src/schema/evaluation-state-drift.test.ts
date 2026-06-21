import { EVALUATION_STATE_ORDER } from "@iep/domain/evaluations";
import { describe, expect, it } from "vitest";
import { evaluationStateEnum } from "../schema";

// Schema-drift guard for evaluation_state. The data-side enum and the
// domain-side EVALUATION_STATE_ORDER must stay aligned — any new state
// added to the DB needs a matching entry in domain or the pipeline
// funnel + REED queue + specialist landing silently drop rows in the
// missing state.

describe("evaluation_state vs domain EVALUATION_STATE_ORDER", () => {
  it("every schema enum value is present in EVALUATION_STATE_ORDER", () => {
    const order = new Set<string>(EVALUATION_STATE_ORDER);
    for (const s of evaluationStateEnum.enumValues) {
      expect(
        order.has(s),
        `evaluation_state "${s}" exists in the schema enum but not in EVALUATION_STATE_ORDER — add it to packages/domain/src/evaluations/machine.ts so the UI surfaces (/admin/pipeline, /specialist/reed-queue, /specialist) don't silently drop rows in this state.`,
      ).toBe(true);
    }
  });

  it("EVALUATION_STATE_ORDER has no orphans pointing at non-existent enum values", () => {
    const enumSet = new Set<string>(evaluationStateEnum.enumValues);
    for (const s of EVALUATION_STATE_ORDER) {
      expect(
        enumSet.has(s),
        `EVALUATION_STATE_ORDER has "${s}" but the schema enum doesn't — remove it`,
      ).toBe(true);
    }
  });

  it("order arrays have the same length", () => {
    expect(EVALUATION_STATE_ORDER.length).toBe(
      evaluationStateEnum.enumValues.length,
    );
  });
});
