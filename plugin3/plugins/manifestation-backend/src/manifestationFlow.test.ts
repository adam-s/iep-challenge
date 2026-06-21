/**
 * manifestationFlow through a FlowStore, with focus on the §300.530(e)(1) GUARD:
 * determine_is_manifestation with BOTH prongs false must NOT transition (the
 * machine backstop to the router's BAD_REQUEST), while one prong true does.
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { FlowStore } from "@keystone/state-machine";
import { manifestationFlowMachine } from "./manifestationFlow.js";

const store = () => new FlowStore(drizzle(new Database(":memory:")));
const at = "2026-06-01T00:00:00.000Z";

function toInReview(fs: FlowStore, key: string) {
  fs.send(manifestationFlowMachine, key, { type: "schedule_meeting", at, scheduledFor: "2026-06-10" });
  fs.send(manifestationFlowMachine, key, { type: "convene", at });
}

describe("manifestationFlow", () => {
  it("triggered → scheduled → in_review", () => {
    const fs = store();
    expect(fs.send(manifestationFlowMachine, "m1", { type: "schedule_meeting", at, scheduledFor: "2026-06-10" })).toMatchObject({
      state: "scheduled",
      changed: true,
    });
    expect(fs.send(manifestationFlowMachine, "m1", { type: "convene", at })).toMatchObject({ state: "in_review", changed: true });
  });

  it("GUARD: determine_is with both prongs false is a NO-OP (stays in_review)", () => {
    const fs = store();
    toInReview(fs, "m1");
    expect(
      fs.send(manifestationFlowMachine, "m1", {
        type: "determine_is_manifestation",
        at,
        relatednessIsManifestation: false,
        implementationFailureCausedIt: false,
        relatednessBasis: "n/a",
        implementationBasis: "n/a",
      }),
    ).toMatchObject({ state: "in_review", changed: false });
  });

  it("determine_is with one prong true transitions to is_manifestation", () => {
    const fs = store();
    toInReview(fs, "m1");
    expect(
      fs.send(manifestationFlowMachine, "m1", {
        type: "determine_is_manifestation",
        at,
        relatednessIsManifestation: false,
        implementationFailureCausedIt: true,
        relatednessBasis: "x",
        implementationBasis: "y",
      }),
    ).toMatchObject({ state: "is_manifestation", changed: true });
  });

  it("determine_not always transitions; withdraw works from triggered/scheduled/in_review", () => {
    const a = store();
    toInReview(a, "m1");
    expect(a.send(manifestationFlowMachine, "m1", { type: "determine_not_manifestation", at, relatednessBasis: "x", implementationBasis: "y" })).toMatchObject({
      state: "not_manifestation",
      changed: true,
    });
    const b = store();
    expect(b.send(manifestationFlowMachine, "m2", { type: "withdraw", at })).toMatchObject({ state: "withdrawn", changed: true });
  });
});
