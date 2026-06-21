import { describe, expect, it } from "vitest";
import { c, definePlugin, type Op } from "@plugin/core";
import { createHost } from "./createHost.js";
import { createMutator, Mutator, MutatorError } from "./mutator.js";
import { InMemorySource } from "./inMemorySource.js";

function setup(layers: ReadonlyArray<readonly [string, unknown]>) {
  const Gate = c.object({
    id: c.string().identity(),
    severity: c.enum(["block", "warn", "off"]).floor(),
  });
  const plugin = definePlugin({
    id: "p",
    version: "1",
    contributes: {
      sections: {
        gates: c.list(Gate).merge("keyed"),
      },
    },
  });
  const source = new InMemorySource(layers);
  const host = createHost({ plugins: [plugin], source });
  const mutator = createMutator(host);
  return { source, host, mutator };
}

describe("Mutator — preview", () => {
  it("returns current state when ops list is empty", async () => {
    const { mutator } = setup([
      ["federal", { gates: [{ id: "a", severity: "warn" }] }],
    ]);
    const result = await mutator.preview([]);
    expect(result.modifiedLayers.size).toBe(0);
    expect((result.merged.value as { gates: unknown[] }).gates).toHaveLength(1);
  });

  it("applies a set op without writing to source", async () => {
    const { source, mutator } = setup([
      ["federal", { gates: [{ id: "a", severity: "warn" }] }],
    ]);
    const op: Op = {
      op: "set",
      layer: "federal",
      path: ["gates", 0, "severity"],
      value: "block",
    };
    const result = await mutator.preview([op]);

    const previewedGates = (
      result.merged.value as { gates: { id: string; severity: string }[] }
    ).gates;
    expect(previewedGates[0]?.severity).toBe("block");

    const actual = await source.read({ id: "federal" });
    expect((actual as { gates: { severity: string }[] }).gates[0]?.severity).toBe(
      "warn",
    );
  });

  it("groups ops by layer correctly", async () => {
    const { mutator } = setup([
      ["federal", { gates: [{ id: "a", severity: "block" }] }],
      ["district", { gates: [{ id: "a", severity: "warn" }] }],
    ]);
    const ops: Op[] = [
      {
        op: "set",
        layer: "district",
        path: ["gates", 0, "severity"],
        value: "block",
      },
    ];
    const result = await mutator.preview(ops);
    expect(result.modifiedLayers.has("district")).toBe(true);
    expect(result.modifiedLayers.has("federal")).toBe(false);
  });

  it("throws when op targets an unknown layer", async () => {
    const { mutator } = setup([["federal", { gates: [] }]]);
    const op: Op = {
      op: "set",
      layer: "phantom",
      path: ["gates", 0, "severity"],
      value: "block",
    };
    await expect(mutator.preview([op])).rejects.toThrow(
      /unknown layer "phantom"/,
    );
  });

  it("enforces floor INSIDE keyed-list items (D-0012 closed)", async () => {

    
    
    const { mutator } = setup([
      ["federal", { gates: [{ id: "a", severity: "block" }] }],
      ["district", { gates: [{ id: "a", severity: "block" }] }],
    ]);
    const op: Op = {
      op: "set",
      layer: "district",
      path: ["gates", 0, "severity"],
      value: "off",
    };
    const result = await mutator.preview([op]);

    expect(
      (result.merged.value as { gates: { severity: string }[] }).gates[0]
        ?.severity,
    ).toBe("block");

    expect(result.modifiedLayers.get("district")).toEqual({
      gates: [{ id: "a", severity: "off" }],
    });
  });
});

describe("Mutator — apply", () => {
  it("persists modified layers on success", async () => {
    const { source, mutator } = setup([
      ["federal", { gates: [{ id: "a", severity: "warn" }] }],
    ]);
    const op: Op = {
      op: "set",
      layer: "federal",
      path: ["gates", 0, "severity"],
      value: "block",
    };
    const result = await mutator.apply([op], "test-user");
    expect(result.author).toBe("test-user");
    expect(result.appliedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const persisted = await source.read({ id: "federal" });
    expect(
      (persisted as { gates: { severity: string }[] }).gates[0]?.severity,
    ).toBe("block");
  });

  it("does not write when preview throws (atomic all-or-none)", async () => {
    const { source, mutator } = setup([
      ["federal", { gates: [{ id: "a", severity: "warn" }] }],
    ]);
    const op: Op = {
      op: "set",
      layer: "phantom",
      path: [],
      value: {},
    };
    await expect(mutator.apply([op], "test-user")).rejects.toThrow(
      MutatorError,
    );
    
    const persisted = await source.read({ id: "federal" });
    expect(
      (persisted as { gates: { severity: string }[] }).gates[0]?.severity,
    ).toBe("warn");
  });

  it("empty ops is a no-op apply (returns success without writing)", async () => {
    const { source, mutator } = setup([["L", { gates: [] }]]);
    const before = await source.fingerprint();
    const result = await mutator.apply([], "test-user");
    expect(result.modifiedLayers.size).toBe(0);
    const after = await source.fingerprint();
    expect(after).toBe(before);
  });

  it("rejects an op set spanning more than one layer (write-back is not transactional)", async () => {
    const { source, mutator } = setup([
      ["federal", { gates: [{ id: "a", severity: "warn" }] }],
      ["district", { gates: [{ id: "a", severity: "warn" }] }],
    ]);
    // Both ops validate (tightening to block respects the floor), so preview
    // succeeds — the guard fires on the two-layer write-back, not validation.
    const ops: Op[] = [
      { op: "set", layer: "federal", path: ["gates", 0, "severity"], value: "block" },
      { op: "set", layer: "district", path: ["gates", 0, "severity"], value: "block" },
    ];
    await expect(mutator.apply(ops, "test-user")).rejects.toThrow(
      /spans 2 layers/,
    );
    // Nothing was written — federal is untouched.
    const persisted = await source.read({ id: "federal" });
    expect(
      (persisted as { gates: { severity: string }[] }).gates[0]?.severity,
    ).toBe("warn");
  });
});

describe("Mutator — list.add", () => {
  it("appends an item to a list", async () => {
    const { mutator } = setup([
      ["L", { gates: [{ id: "a", severity: "warn" }] }],
    ]);
    const op: Op = {
      op: "list.add",
      layer: "L",
      path: ["gates"],
      item: { id: "b", severity: "block" },
    };
    const result = await mutator.preview([op]);
    expect(
      (result.merged.value as { gates: { id: string }[] }).gates.map(
        (g) => g.id,
      ),
    ).toEqual(["a", "b"]);
  });

  it("creates the list if it doesn't exist", async () => {
    const { mutator } = setup([["L", {}]]);
    const op: Op = {
      op: "list.add",
      layer: "L",
      path: ["gates"],
      item: { id: "first", severity: "block" },
    };
    const result = await mutator.preview([op]);
    expect(
      (result.merged.value as { gates: { id: string }[] }).gates,
    ).toHaveLength(1);
  });
});

describe("Mutator — list.update", () => {
  it("patches the identified item", async () => {
    const { mutator } = setup([
      [
        "L",
        {
          gates: [
            { id: "a", severity: "warn" },
            { id: "b", severity: "block" },
          ],
        },
      ],
    ]);
    const op: Op = {
      op: "list.update",
      layer: "L",
      path: ["gates"],
      identity: "a",
      patch: { severity: "block" },
    };
    const result = await mutator.preview([op]);
    const gates = (result.merged.value as { gates: { id: string; severity: string }[] }).gates;
    expect(gates.find((g) => g.id === "a")?.severity).toBe("block");
    expect(gates.find((g) => g.id === "b")?.severity).toBe("block"); 
  });

  it("non-existent identity is a no-op", async () => {
    const { mutator } = setup([
      ["L", { gates: [{ id: "a", severity: "warn" }] }],
    ]);
    const op: Op = {
      op: "list.update",
      layer: "L",
      path: ["gates"],
      identity: "missing",
      patch: { severity: "block" },
    };
    const result = await mutator.preview([op]);
    expect(
      (result.merged.value as { gates: { severity: string }[] }).gates[0]
        ?.severity,
    ).toBe("warn");
  });
});

describe("Mutator — list.remove", () => {
  it("removes the identified item", async () => {
    const { mutator } = setup([
      [
        "L",
        {
          gates: [
            { id: "a", severity: "warn" },
            { id: "b", severity: "block" },
          ],
        },
      ],
    ]);
    const op: Op = {
      op: "list.remove",
      layer: "L",
      path: ["gates"],
      identity: "a",
    };
    const result = await mutator.preview([op]);
    const gates = (result.merged.value as { gates: { id: string }[] }).gates;
    expect(gates.map((g) => g.id)).toEqual(["b"]);
  });
});

describe("Mutator — list.reorder", () => {
  it("reorders the list to match the identity sequence", async () => {
    const { mutator } = setup([
      [
        "L",
        {
          gates: [
            { id: "a", severity: "block" },
            { id: "b", severity: "warn" },
            { id: "c", severity: "off" },
          ],
        },
      ],
    ]);
    const op: Op = {
      op: "list.reorder",
      layer: "L",
      path: ["gates"],
      identities: ["c", "a", "b"],
    };
    const result = await mutator.preview([op]);
    const gates = (result.merged.value as { gates: { id: string }[] }).gates;
    expect(gates.map((g) => g.id)).toEqual(["c", "a", "b"]);
  });

  it("items not in the identities list are appended in original order", async () => {
    const { mutator } = setup([
      [
        "L",
        {
          gates: [
            { id: "a", severity: "block" },
            { id: "b", severity: "warn" },
            { id: "c", severity: "off" },
          ],
        },
      ],
    ]);
    const op: Op = {
      op: "list.reorder",
      layer: "L",
      path: ["gates"],
      identities: ["c"],
    };
    const result = await mutator.preview([op]);
    const gates = (result.merged.value as { gates: { id: string }[] }).gates;
    
    expect(gates.map((g) => g.id)).toEqual(["c", "a", "b"]);
  });
});

describe("Mutator — multiple ops batched", () => {
  it("applies multiple ops to one layer sequentially", async () => {
    const { mutator } = setup([
      ["L", { gates: [{ id: "a", severity: "warn" }] }],
    ]);
    const ops: Op[] = [
      {
        op: "list.add",
        layer: "L",
        path: ["gates"],
        item: { id: "b", severity: "block" },
      },
      {
        op: "list.update",
        layer: "L",
        path: ["gates"],
        identity: "a",
        patch: { severity: "block" },
      },
    ];
    const result = await mutator.preview(ops);
    const gates = (result.merged.value as { gates: { id: string; severity: string }[] }).gates;
    expect(gates).toHaveLength(2);
    expect(gates.find((g) => g.id === "a")?.severity).toBe("block");
    expect(gates.find((g) => g.id === "b")?.severity).toBe("block");
  });

  it("applies ops across multiple layers in one preview", async () => {
    const { mutator } = setup([
      ["L1", { gates: [{ id: "a", severity: "warn" }] }],
      ["L2", { gates: [{ id: "b", severity: "block" }] }],
    ]);
    const ops: Op[] = [
      {
        op: "list.add",
        layer: "L1",
        path: ["gates"],
        item: { id: "c", severity: "block" },
      },
      {
        op: "list.remove",
        layer: "L2",
        path: ["gates"],
        identity: "b",
      },
    ];
    const result = await mutator.preview(ops);
    expect(result.modifiedLayers.size).toBe(2);
    expect(result.modifiedLayers.has("L1")).toBe(true);
    expect(result.modifiedLayers.has("L2")).toBe(true);
  });
});

describe("Mutator — instance", () => {
  it("createMutator returns a Mutator instance", () => {
    const { mutator } = setup([["L", { gates: [] }]]);
    expect(mutator).toBeInstanceOf(Mutator);
  });
});
