import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { createMachine } from "xstate";
import { FlowStore, defineFlow } from "./index.js";

const greeter = defineFlow(
  createMachine({
    id: "test.greeter",
    initial: "idle",
    states: { idle: { on: { GREET: "greeted" } }, greeted: { on: { RESET: "idle" } } },
  }),
);

function store() {
  return new FlowStore(drizzle(new Database(":memory:")));
}

describe("FlowStore", () => {
  it("starts at the machine's initial state", () => {
    expect(store().state(greeter, "k1")).toBe("idle");
  });

  it("advances and persists snapshots across loads", () => {
    const s = store();
    const r = s.send(greeter, "k1", { type: "GREET" });
    expect(r).toEqual({ state: "greeted", changed: true });
    // a fresh read sees the persisted state
    expect(s.state(greeter, "k1")).toBe("greeted");
  });

  it("ignores events invalid in the current state (no change)", () => {
    const s = store();
    const r = s.send(greeter, "k2", { type: "RESET" }); // RESET not valid in idle
    expect(r).toEqual({ state: "idle", changed: false });
  });

  it("keys are independent", () => {
    const s = store();
    s.send(greeter, "a", { type: "GREET" });
    expect(s.state(greeter, "a")).toBe("greeted");
    expect(s.state(greeter, "b")).toBe("idle");
  });

  it("park() writes a snapshot later sends transition FROM (the seed-system seam)", () => {
    const s = store();
    // Without park, a flow with no snapshot replays from `initial` — the seeded
    // row/machine divergence this API exists to close.
    s.park(greeter.id, "seeded", "greeted");
    expect(s.state(greeter, "seeded")).toBe("greeted");
    expect(s.send(greeter, "seeded", { type: "RESET" })).toEqual({ state: "idle", changed: true });
  });

  it("park() overwrites a previously advanced snapshot (force-to-state)", () => {
    const s = store();
    s.send(greeter, "k", { type: "GREET" });
    s.park(greeter.id, "k", "idle"); // the hello reset semantic
    expect(s.state(greeter, "k")).toBe("idle");
    expect(s.send(greeter, "k", { type: "GREET" }).changed).toBe(true);
  });
});
