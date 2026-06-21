import { describe, expect, it } from "vitest";
import { c, createApiRef, definePlugin, type Op } from "@plugin/core";
import { createTestHost } from "./createTestHost.js";

describe("createTestHost", () => {
  it("composes a plugin with seeded layers + resolver returns merged config", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: {
        sections: {
          gates: c.list(
            c.object({
              id: c.string().identity(),
              severity: c.enum(["block", "warn", "off"]),
            }),
          ),
        },
      },
    });
    const { resolver } = await createTestHost({
      plugins: [plugin],
      layers: [
        ["federal", { gates: [{ id: "a", severity: "block" }] }],
      ],
    });
    const merged = await resolver.layers();
    expect(merged.value).toEqual({
      gates: [{ id: "a", severity: "block" }],
    });
  });

  it("returns a working mutator that previews + applies", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: {
        sections: { gates: c.object({ severity: c.string() }) },
      },
    });
    const { source, mutator } = await createTestHost({
      plugins: [plugin],
      layers: [["L", { gates: { severity: "warn" } }]],
    });
    const op: Op = {
      op: "set",
      layer: "L",
      path: ["gates", "severity"],
      value: "block",
    };
    await mutator.apply([op], "test");
    expect(await source.read({ id: "L" })).toEqual({
      gates: { severity: "block" },
    });
  });

  it("exposes the InMemorySource for direct test manipulation", async () => {
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: {
        sections: { x: c.object({ v: c.string() }) },
      },
    });
    const { source, resolver } = await createTestHost({
      plugins: [plugin],
      layers: [["L", { x: { v: "first" } }]],
    });
    // Mutate source directly (bypassing the Mutator) — simulates an
    // out-of-band edit.
    await source.write({ id: "L" }, { x: { v: "second" } });
    const merged = await resolver.reload();
    expect(merged.value).toEqual({ x: { v: "second" } });
  });

  it("applies API overrides from the apis option", async () => {
    interface GreeterApi {
      greet(): string;
    }
    const greeterRef = createApiRef<GreeterApi>({ id: "plugin.greeter" });
    const provider = definePlugin({
      id: "provider",
      version: "1",
      contributes: { apiRefs: [greeterRef] },
      activate: (ctx) => {
        ctx.api.register(greeterRef, { greet: () => "real" });
      },
    });
    const { host } = await createTestHost({
      plugins: [provider],
      apis: [{ ref: greeterRef, impl: { greet: () => "stubbed" } }],
    });
    expect(host.apiRegistry.get(greeterRef).greet()).toBe("stubbed");
  });

  it("with no layers, plugins still activate and resolver returns empty config", async () => {
    let activated = false;
    const plugin = definePlugin({
      id: "p",
      version: "1",
      contributes: {},
      activate: () => {
        activated = true;
      },
    });
    const { resolver } = await createTestHost({ plugins: [plugin] });
    expect(activated).toBe(true);
    expect((await resolver.layers()).value).toEqual({});
  });

  it("multi-plugin composition: both plugins see their config + cross-plugin via ApiRef", async () => {
    interface CounterApi {
      next(): number;
    }
    const counterRef = createApiRef<CounterApi>({ id: "plugin.counter" });
    let valueSeenByConsumer: number | undefined;

    const provider = definePlugin({
      id: "provider",
      version: "1",
      contributes: { apiRefs: [counterRef] },
      activate: (ctx) => {
        let n = 0;
        ctx.api.register(counterRef, { next: () => ++n });
      },
    });
    const consumer = definePlugin({
      id: "consumer",
      version: "1",
      contributes: {},
      consumes: [counterRef],
      activate: (ctx) => {
        valueSeenByConsumer = ctx.api.get(counterRef).next();
      },
    });
    await createTestHost({ plugins: [provider, consumer] });
    expect(valueSeenByConsumer).toBe(1);
  });

  it("end-to-end: schema + layers + mutator + provenance", async () => {
    const Gate = c.object({
      id: c.string().identity(),
      severity: c.enum(["block", "warn", "off"]),
      citation: c.string().optional(),
    });
    const plugin = definePlugin({
      id: "gates",
      version: "1",
      contributes: {
        sections: { gates: c.list(Gate).merge("keyed") },
      },
    });
    const { resolver, mutator } = await createTestHost({
      plugins: [plugin],
      layers: [
        ["federal", { gates: [{ id: "a", severity: "block" }] }],
        ["district", { gates: [{ id: "a", severity: "warn", citation: "34 CFR" }] }],
      ],
    });

    // Initial merge:
    const initial = await resolver.layers();
    const initialGates = (
      initial.value as { gates: { id: string; severity: string; citation?: string }[] }
    ).gates;
    expect(initialGates[0]?.severity).toBe("warn"); // district override
    expect(initialGates[0]?.citation).toBe("34 CFR");
    // Per-field provenance (post-D-0012):
    expect(initial.provenance.get(".gates[0].severity")).toBe("district");
    expect(initial.provenance.get(".gates[0].citation")).toBe("district");
    // id is set in both layers; district (higher precedence) wins.
    expect(initial.provenance.get(".gates[0].id")).toBe("district");

    // Mutate via list.update.
    await mutator.apply(
      [
        {
          op: "list.update",
          layer: "district",
          path: ["gates"],
          identity: "a",
          patch: { citation: "20 USC §1414" },
        },
      ],
      "test-user",
    );

    // Refresh + verify.
    const after = await resolver.reload();
    const afterGates = (
      after.value as { gates: { id: string; severity: string; citation?: string }[] }
    ).gates;
    expect(afterGates[0]?.citation).toBe("20 USC §1414");
  });
});
