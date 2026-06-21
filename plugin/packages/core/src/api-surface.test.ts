/**
 * API surface snapshot for @plugin/core.
 *
 * The exports of this package ARE the public contract. Any change here
 * ripples to every plugin and every host. Snapshot diffs surface drift
 * in PR review before the change cascades.
 *
 * Per DECISIONS.md D-0007: vitest toMatchSnapshot for code-derived
 * snapshots (per package, in __snapshots__/); plugin/snapshots/phase-N/
 * for binary/visual artifacts.
 */
import { describe, expect, it } from "vitest";
import * as core from "./index.js";
import { definePlugin } from "./index.js";

describe("@plugin/core api surface", () => {
  it("exports the expected names", () => {
    expect(Object.keys(core).sort()).toMatchSnapshot();
  });

  it("definePlugin output has the expected shape (minimal manifest)", () => {
    const p = definePlugin({
      id: "snapshot-minimal",
      version: "1.0.0",
      contributes: {},
    });
    expect(p).toMatchSnapshot();
  });

  it("definePlugin output has the expected shape (full manifest)", () => {
    const p = definePlugin({
      id: "snapshot-full",
      version: "2.3.4",
      contributes: {
        permissions: ["snapshot:edit"],
        auditEmitters: ["snapshot.created", "snapshot.updated"],
      },
      consumes: [],
    });
    expect(p).toMatchSnapshot();
  });

  it("the public barrel does NOT export TEST_API_OVERRIDE_TOKEN — only @plugin/core/testing does (external review #3 P2/P3 #5)", async () => {
    // External review #3 P2/P3 #5: the test-only override token
    // used to be re-exported from the public @plugin/core barrel,
    // defeating the gate (any production code that imported it
    // could call ApiRegistry.override and replace registered impls
    // at runtime). The token now lives behind @plugin/core/testing
    // — a separate, explicit, greppable subpath.
    expect(Object.keys(core)).not.toContain("TEST_API_OVERRIDE_TOKEN");
    expect(Object.keys(core)).not.toContain("TestApiOverrideToken");
    // The testing subpath DOES export it.
    const testing = await import("./testing.js");
    expect(Object.keys(testing)).toContain("TEST_API_OVERRIDE_TOKEN");
  });
});
