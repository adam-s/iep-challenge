// Tranche-1.1 snapshot: the @plugin/service-auth public surface.
// Pins exported names so an unintended addition / removal surfaces
// in PR review.
import { describe, expect, it } from "vitest";
import * as auth from "@plugin/service-auth";

describe("@plugin/service-auth surface", () => {
  it("exports the expected public names", () => {
    expect(Object.keys(auth).sort()).toMatchSnapshot();
  });
});
