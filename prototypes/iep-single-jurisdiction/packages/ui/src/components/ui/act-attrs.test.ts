import { describe, expect, it } from "vitest";
import { actAttrs } from "./act-attrs";

// actAttrs is the canonical emission point for data-act / data-intent /
// data-subject. ActButton + ActLink delegate to it; apps/web call sites
// invoke it directly when they need custom button styling. These tests
// pin the runtime contract; the type-level "ActName must exist in ACTS"
// + "intent required iff registry declares one" guarantees are enforced
// by tsc and verified separately by the workspace typecheck.

describe("actAttrs", () => {
  it("returns data-act for a known act with no subject", () => {
    const attrs = actAttrs("observation.log");
    expect(attrs["data-act"]).toBe("observation.log");
    expect(attrs["data-subject"]).toBeUndefined();
    expect(attrs["data-intent"]).toBeUndefined();
  });

  it("returns data-subject when subjectId is provided", () => {
    const attrs = actAttrs("notice.acknowledge", { subjectId: "abc-123" });
    expect(attrs["data-subject"]).toBe("abc-123");
  });

  it("returns data-intent when intent is provided", () => {
    // evaluation.transition has intents in the registry — pass one.
    const attrs = actAttrs("evaluation.transition", {
      intent: "report_drafted",
      subjectId: "eval-1",
    });
    expect(attrs["data-intent"]).toBe("report_drafted");
    expect(attrs["data-subject"]).toBe("eval-1");
  });

  it("omits undefined keys (won't shadow downstream {...rest} spreads)", () => {
    const attrs = actAttrs("observation.log");
    // The shape must not include keys with undefined values — a
    // <button data-intent={undefined}> spread would still render
    // the attribute as data-intent="undefined" in some React modes
    // OR shadow a same-named attr from later spreads. Keep keys
    // out of the object entirely.
    expect("data-intent" in attrs).toBe(false);
    expect("data-subject" in attrs).toBe(false);
  });

  it("throws on an unknown act (defensive guard for dynamic call sites)", () => {
    // The TS type makes the literal case impossible; the runtime
    // throw catches `actAttrs(name as ActName)` where `name` came
    // from user input or untyped JSON.
    expect(() =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      actAttrs("observation.lgo" as any),
    ).toThrow(/Unknown act/);
  });
});
