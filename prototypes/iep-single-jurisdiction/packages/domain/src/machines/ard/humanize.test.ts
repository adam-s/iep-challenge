import { describe, expect, it } from "vitest";
import {
  humanizeAgreementPosture,
  humanizeArdRole,
  humanizeArdState,
} from "./humanize";

describe("humanizeArdState", () => {
  it("maps each known atomic state to an operator-facing label", () => {
    expect(humanizeArdState("proposed")).toBe("Proposed");
    expect(humanizeArdState("notice_pending")).toBe(
      "Notice period (5 school days)",
    );
    expect(humanizeArdState("in_meeting")).toBe("In meeting");
    expect(humanizeArdState("reconciled")).toBe("Reconciled");
    expect(humanizeArdState("recess_pending")).toBe("10-day recess");
    expect(humanizeArdState("adjourned_recording")).toBe(
      "Adjourned — recording",
    );
    expect(humanizeArdState("forced_implementation")).toBe(
      "Forced implementation",
    );
  });

  it("maps the three finalized substates", () => {
    expect(humanizeArdState("finalized.locked")).toBe("Finalized");
    expect(humanizeArdState("finalized.amendment_drafting")).toBe(
      "Finalized — amendment drafting",
    );
    expect(humanizeArdState("finalized.amendment_signed")).toBe(
      "Finalized — amendment signed",
    );
  });

  it("falls back to the raw value for unknown states (so new chart states stay visible)", () => {
    expect(humanizeArdState("not_a_real_state")).toBe("not_a_real_state");
  });
});

describe("humanizeArdRole", () => {
  it("maps the canonical required roles to operator-facing labels", () => {
    expect(humanizeArdRole("lea_representative")).toBe("LEA representative");
    expect(humanizeArdRole("special_ed_teacher")).toBe("Special-ed teacher");
    expect(humanizeArdRole("parent")).toBe("Parent / guardian");
    expect(humanizeArdRole("transition_designee")).toBe("Transition designee");
  });

  it("falls back to the raw value for unknown roles", () => {
    expect(humanizeArdRole("not_a_role")).toBe("not_a_role");
  });
});

describe("humanizeAgreementPosture", () => {
  it("maps the three postures", () => {
    expect(humanizeAgreementPosture("agree")).toBe("Agree");
    expect(humanizeAgreementPosture("disagree")).toBe("Disagree");
    expect(humanizeAgreementPosture("agree_with_exceptions")).toBe(
      "Agree w/ exceptions",
    );
  });

  it("falls back to the raw value for unknown postures", () => {
    expect(humanizeAgreementPosture("yolo")).toBe("yolo");
  });
});
