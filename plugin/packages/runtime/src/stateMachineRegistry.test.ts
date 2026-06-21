import { describe, expect, it } from "vitest";
import { createMachine } from "xstate";
import { defineStateMachine, type SnapshotStore } from "@plugin/core";
import { StateMachineRegistry } from "./stateMachineRegistry.js";

function makeMemorySnapshotStore(): SnapshotStore & {
  size(): number;
  raw: Map<string, unknown>;
} {
  const raw = new Map<string, unknown>();
  return {
    raw,
    get(id) {
      return raw.get(id);
    },
    set(id, snapshot) {
      raw.set(id, snapshot);
    },
    size() {
      return raw.size;
    },
  };
}

describe("StateMachineRegistry", () => {
  function buildToggleMachine() {
    return createMachine({
      id: "toggle",
      initial: "off",
      states: {
        off: { on: { FLIP: "on" } },
        on: { on: { FLIP: "off" } },
      },
    });
  }

  it("registers a bare xstate machine under the map-key local name", () => {
    const r = new StateMachineRegistry();
    r.register("example", "toggle", buildToggleMachine());
    expect(r.has("example.toggle")).toBe(true);
    expect(r.ids()).toEqual(["example.toggle"]);
  });

  it("registers a { name, machine } spec under the spec's name (not the map key)", () => {
    const r = new StateMachineRegistry();
    r.register(
      "example",
      "ignored-key",
      defineStateMachine({ name: "explicit", machine: buildToggleMachine() }),
    );
    expect(r.has("example.explicit")).toBe(true);
    expect(r.has("example.ignored-key")).toBe(false);
  });

  it("rejects duplicate qualified-name registrations", () => {
    const r = new StateMachineRegistry();
    r.register("plug", "toggle", buildToggleMachine());
    expect(() =>
      r.register("plug", "toggle", buildToggleMachine()),
    ).toThrowError(/duplicate machine/);
  });

  it("creates a fresh xstate actor at the initial state", () => {
    const r = new StateMachineRegistry();
    r.register("example", "toggle", buildToggleMachine());
    const actor = r.create("example.toggle");
    expect(actor.getSnapshot().value).toBe("off");
  });

  it("send() advances actor state per the machine's transitions", () => {
    const r = new StateMachineRegistry();
    r.register("example", "toggle", buildToggleMachine());
    const actor = r.create("example.toggle");
    r.send(actor, { type: "FLIP" });
    expect(actor.getSnapshot().value).toBe("on");
    r.send(actor, { type: "FLIP" });
    expect(actor.getSnapshot().value).toBe("off");
  });

  it("create throws for an unknown machine name", () => {
    const r = new StateMachineRegistry();
    expect(() => r.create("unknown.machine")).toThrowError(
      /unknown machine "unknown.machine"/,
    );
  });

  it("ignores events with no defined transition (xstate default behavior)", () => {
    const r = new StateMachineRegistry();
    r.register("example", "toggle", buildToggleMachine());
    const actor = r.create("example.toggle");
    r.send(actor, { type: "NOPE" });
    expect(actor.getSnapshot().value).toBe("off");
  });

  it("createOrRestore returns a fresh actor when no snapshot exists", async () => {
    const r = new StateMachineRegistry();
    r.register("example", "toggle", buildToggleMachine());
    const store = makeMemorySnapshotStore();
    const actor = await r.createOrRestore("example.toggle", "m1", store);
    expect(actor.getSnapshot().value).toBe("off");
    expect(store.size()).toBe(0);
  });

  it("createOrRestore restores the saved snapshot", async () => {
    const r = new StateMachineRegistry();
    r.register("example", "toggle", buildToggleMachine());
    const store = makeMemorySnapshotStore();
    const first = await r.createOrRestore("example.toggle", "m1", store);
    await r.sendAndPersist(first, { type: "FLIP" }, "m1", store);
    expect(first.getSnapshot().value).toBe("on");
    expect(store.size()).toBe(1);
    const second = await r.createOrRestore("example.toggle", "m1", store);
    expect(second.getSnapshot().value).toBe("on");
  });

  it("sendAndPersist persists after every transition", async () => {
    const r = new StateMachineRegistry();
    r.register("example", "toggle", buildToggleMachine());
    const store = makeMemorySnapshotStore();
    const actor = await r.createOrRestore("example.toggle", "m1", store);
    await r.sendAndPersist(actor, { type: "FLIP" }, "m1", store);
    await r.sendAndPersist(actor, { type: "FLIP" }, "m1", store);
    expect(actor.getSnapshot().value).toBe("off");
    const restored = await r.createOrRestore("example.toggle", "m1", store);
    expect(restored.getSnapshot().value).toBe("off");
  });

  it("two instance ids isolate their snapshots", async () => {
    const r = new StateMachineRegistry();
    r.register("example", "toggle", buildToggleMachine());
    const store = makeMemorySnapshotStore();
    const a = await r.createOrRestore("example.toggle", "alpha", store);
    const b = await r.createOrRestore("example.toggle", "beta", store);
    await r.sendAndPersist(a, { type: "FLIP" }, "alpha", store);
    expect(b.getSnapshot().value).toBe("off");
    expect(
      (await r.createOrRestore("example.toggle", "alpha", store)).getSnapshot()
        .value,
    ).toBe("on");
    expect(
      (await r.createOrRestore("example.toggle", "beta", store)).getSnapshot()
        .value,
    ).toBe("off");
  });

  it("createOrRestore throws for an unknown machine name", async () => {
    const r = new StateMachineRegistry();
    const store = makeMemorySnapshotStore();
    await expect(
      r.createOrRestore("unknown.machine", "m1", store),
    ).rejects.toThrowError(/unknown machine "unknown.machine"/);
  });

  it("createOrRestore: seedInput is applied ONLY on first run; ignored on every subsequent restore (iter 28 contract pin)", async () => {
    // The comment at createOrRestore (stateMachineRegistry.ts:134-138)
    // documents that `input` is passed to createActor only when there
    // is no prior snapshot. On subsequent restores the snapshot carries
    // forward context-state and input is silently dropped. This test
    // pins that contract.
    //
    // Why it matters: a buggy refactor that re-applied input on every
    // call would let a caller silently REWRITE a machine's seeded
    // context by passing a different `input` to a later
    // createOrRestore. For machines whose context encodes domain rules
    // (e.g. requiredRoles for ARD lifecycle), that's a way for a
    // caller to mutate the rules of an in-flight workflow by passing
    // a "more permissive" input on restore.
    const r = new StateMachineRegistry();
    // A context-bearing machine: initial context comes from input,
    // subsequent FLIPs don't touch context.
    const m = createMachine({
      id: "ctx",
      initial: "off",
      types: {
        context: {} as { readonly seedFrom: string },
        input: {} as { readonly seedFrom: string },
      },
      context: ({ input }) => ({ seedFrom: input.seedFrom }),
      states: {
        off: { on: { FLIP: "on" } },
        on: { on: { FLIP: "off" } },
      },
    });
    r.register("example", "ctx", m);
    const store = makeMemorySnapshotStore();

    // First run: seedInput "alpha" lands in context.
    const first = await r.createOrRestore("example.ctx", "i1", store, {
      seedFrom: "alpha",
    });
    expect(first.getSnapshot().context).toEqual({ seedFrom: "alpha" });
    await r.sendAndPersist(first, { type: "FLIP" }, "i1", store);

    // Restore with a DIFFERENT seedInput. The store has a snapshot, so
    // input is ignored — context stays "alpha", not "beta".
    const restored = await r.createOrRestore("example.ctx", "i1", store, {
      seedFrom: "beta",
    });
    expect(restored.getSnapshot().context).toEqual({ seedFrom: "alpha" });
    expect(restored.getSnapshot().value).toBe("on");

    // Restore again with NO input — still "alpha".
    const restoredAgain = await r.createOrRestore("example.ctx", "i1", store);
    expect(restoredAgain.getSnapshot().context).toEqual({ seedFrom: "alpha" });
  });

  it("createOrRestore: registry does NOT namespace store keys by machine name — two different machines sharing one store with the same instanceId collide (iter 28 contract pin)", async () => {
    // The registry passes `instanceId` straight through to
    // store.get(instanceId) / store.set(instanceId, snapshot). It does
    // NOT compose a qualified key like `${machineName}:${instanceId}`.
    // That means two DIFFERENT machine registrations sharing the same
    // SnapshotStore with the same instanceId will overwrite each
    // other's snapshots — the second write wins, and a restore of the
    // first machine will read the second machine's snapshot.
    //
    // The intended-usage pattern (visible in plugins/meetings/src/store.ts)
    // is one store per machine type. This test pins the contract so a
    // future refactor that adds key-namespacing would surface as a
    // failure here, AND a plugin author can grep this test to discover
    // the constraint.
    //
    // xstate is tolerant of cross-machine snapshot restoration when
    // the state-name sets happen to overlap (both machines below have
    // "off" / "on" states), so the cross-feed actually succeeds —
    // which is the worst kind of silent collision and the reason to
    // pin the contract.
    const r = new StateMachineRegistry();
    const toggle = createMachine({
      id: "toggle",
      initial: "off",
      states: {
        off: { on: { FLIP: "on" } },
        on: { on: { FLIP: "off" } },
      },
    });
    const otherToggle = createMachine({
      id: "other",
      initial: "off",
      states: {
        off: { on: { FLIP: "on" } },
        on: { on: { FLIP: "off" } },
      },
    });
    r.register("plug", "toggle", toggle);
    r.register("plug", "other", otherToggle);
    const sharedStore = makeMemorySnapshotStore();
    const sameId = "i1";

    // toggle: FLIP once → "on", persist to sharedStore at "i1"
    const t1 = await r.createOrRestore("plug.toggle", sameId, sharedStore);
    await r.sendAndPersist(t1, { type: "FLIP" }, sameId, sharedStore);
    expect(t1.getSnapshot().value).toBe("on");

    // other: same id → reads toggle's snapshot. The contract is "no
    // namespacing"; this assertion proves it. If a future commit adds
    // namespacing, sharedStore would return undefined for "other"'s
    // (machineName, id) tuple, and the other actor would start at
    // "off" instead — flipping this assertion.
    const o1 = await r.createOrRestore("plug.other", sameId, sharedStore);
    expect(o1.getSnapshot().value).toBe("on");

    // sharedStore has exactly ONE entry — the second machine
    // overwrites the first on persist (collision is total, not partial).
    expect(sharedStore.size()).toBe(1);
  });

  it("snapshot store can be async", async () => {
    const r = new StateMachineRegistry();
    r.register("example", "toggle", buildToggleMachine());
    const raw = new Map<string, unknown>();
    const store: SnapshotStore = {
      async get(id) {
        return raw.get(id);
      },
      async set(id, snapshot) {
        raw.set(id, snapshot);
      },
    };
    const actor = await r.createOrRestore("example.toggle", "m1", store);
    await r.sendAndPersist(actor, { type: "FLIP" }, "m1", store);
    const restored = await r.createOrRestore("example.toggle", "m1", store);
    expect(restored.getSnapshot().value).toBe("on");
  });
});
