import { describe, expect, it } from "vitest";
import {
  createApiRef,
  createExtensionPoint,
  defineModule,
  definePlugin,
} from "@plugin/core";
import { createHost, HostValidationError } from "./createHost.js";
import { InMemorySource } from "./inMemorySource.js";

const emptySource = () => new InMemorySource();

describe("createHost — Phase 1 validation", () => {
  it("returns a ValidatedHost when manifests are clean", () => {
    const a = definePlugin({ id: "a", version: "1.0.0", contributes: {} });
    const b = definePlugin({ id: "b", version: "1.0.0", contributes: {} });
    const host = createHost({ plugins: [a, b], source: emptySource() });
    expect(host.plugins).toHaveLength(2);
    expect(host.consumerGraph.get("a")).toEqual([]);
    expect(host.consumerGraph.get("b")).toEqual([]);
  });

  it("throws on duplicate plugin id", () => {
    const a = definePlugin({ id: "x", version: "1", contributes: {} });
    const dup = definePlugin({ id: "x", version: "2", contributes: {} });
    expect(() => createHost({ plugins: [a, dup], source: emptySource() })).toThrow(
      HostValidationError,
    );
    expect(() =>
      createHost({ plugins: [a, dup], source: emptySource() }),
    ).toThrow(/duplicate plugin id "x"/);
  });

  it("throws on the SAME plugin object reference passed twice — not a silent contribution duplicate (iter 29 contract pin)", async () => {
    // Same-id rejection (above) uses two DIFFERENT plugin objects
    // with the same id. This test covers the foot-gun where a caller
    // accidentally passes the same plugin OBJECT REFERENCE twice
    // (e.g., spread of an array that already contained it, or an
    // import-cycle artifact). The check at createHost.ts:151 keys on
    // plugin.id, so it catches reference duplication too — proving
    // the second copy's contributions never silently re-register.
    interface FooApi {
      foo(): string;
    }
    const ref = createApiRef<FooApi>({ id: "iter29.foo" });
    const same = definePlugin({
      id: "same",
      version: "1",
      contributes: { apiRefs: [ref] },
    });
    expect(() =>
      createHost({ plugins: [same, same], source: emptySource() }),
    ).toThrow(HostValidationError);
    expect(() =>
      createHost({ plugins: [same, same], source: emptySource() }),
    ).toThrow(/duplicate plugin id "same"/);
    // The ApiRef-duplicate path (which would surface if the second
    // copy's apiRefs were silently registered before the id-dup
    // check fired) does NOT trigger — the id check comes first AND
    // skips the rest of the contribution scan with `continue`. So
    // the user sees a single, accurate root-cause error, not two.
    try {
      createHost({ plugins: [same, same], source: emptySource() });
    } catch (e) {
      const err = e as HostValidationError;
      // Only one violation; the ApiRef duplicate path doesn't fire.
      expect(err.violations.length).toBe(1);
      expect(err.violations[0]).toMatch(/duplicate plugin id "same"/);
      expect(err.violations[0]).not.toMatch(/ApiRef "iter29\.foo"/);
    }
  });

  it("returned host graph maps are runtime-immutable — set/delete/clear throw (external review #3 P2 #3)", () => {
    // External review #3 P2 #3: previously the host returned
    // `Object.freeze(new Map(...))` which is mutable at runtime —
    // Map.set / Map.delete / Map.clear operate on the internal
    // slot, not on object properties. Code holding the
    // ValidatedHost could mutate consumerGraph / apiRefOwners /
    // extensionPointOwners between createHost() and activate(),
    // changing activation order or owner attribution after
    // validation. immutableMap shim wraps each Map so mutators
    // throw at runtime.
    interface FooApi {
      foo(): void;
    }
    const fooRef = createApiRef<FooApi>({ id: "immutable.foo" });
    const point = createExtensionPoint<string>({ id: "immutable.point" });
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { apiRefs: [fooRef], extensionPoints: [point] },
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: {},
      consumes: [fooRef],
    });
    const host = createHost({ plugins: [a, b], source: emptySource() });

    // Read access works. consumerGraph[id] = plugins this plugin
    // consumes FROM (their apiRefs are pulled in by us); so "b"
    // consumes from "a", and "a"'s consumer list is empty.
    expect(host.consumerGraph.get("b")).toContain("a");
    expect(host.apiRefOwners.get("immutable.foo")).toBe("a");
    expect(host.extensionPointOwners.get("immutable.point")).toBe("a");

    // Mutation throws on every host graph map.
    const consumerGraphMut = host.consumerGraph as unknown as Map<
      string,
      string[]
    >;
    expect(() => consumerGraphMut.set("evil", ["x"])).toThrow(/immutable/);
    expect(() => consumerGraphMut.delete("a")).toThrow(/immutable/);
    expect(() => consumerGraphMut.clear()).toThrow(/immutable/);

    const apiRefOwnersMut = host.apiRefOwners as unknown as Map<string, string>;
    expect(() => apiRefOwnersMut.set("evil.id", "b")).toThrow(/immutable/);
    expect(() => apiRefOwnersMut.delete("immutable.foo")).toThrow(/immutable/);

    const epOwnersMut = host.extensionPointOwners as unknown as Map<
      string,
      string
    >;
    expect(() => epOwnersMut.set("evil.id", "b")).toThrow(/immutable/);
    expect(() => epOwnersMut.delete("immutable.point")).toThrow(/immutable/);

    // The shim's own mutator method properties cannot be re-bound
    // (Object.freeze on the wrapper). A caller cannot replace
    // `.set` with a no-op to bypass the gate.
    expect(() => {
      (host.consumerGraph as unknown as { set: () => void }).set =
        () => undefined;
    }).toThrow();
  });

  it("accepts plugins: [] — an empty host is a valid host (iter 29 contract pin)", () => {
    // Test isolation often constructs a bare host to exercise the
    // wiring layer without any plugin contributions. Pin that this
    // works (returns a host with no plugins, no consumers, no
    // resolved snapshot keys) rather than throwing on empty input.
    // A regression that added a non-empty-plugins guard would land
    // here.
    const host = createHost({ plugins: [], source: emptySource() });
    expect(host.plugins).toEqual([]);
    expect([...host.consumerGraph.keys()]).toEqual([]);
  });

  it("throws on duplicate ApiRef contribution", () => {
    interface FooApi {
      foo(): void;
    }
    const ref = createApiRef<FooApi>({ id: "plugin.foo" });
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { apiRefs: [ref] },
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: { apiRefs: [ref] },
    });
    expect(() => createHost({ plugins: [a, b], source: emptySource() })).toThrow(
      /ApiRef "plugin.foo" is contributed by both/,
    );
  });

  it("throws on duplicate ExtensionPoint contribution", () => {
    const pt = createExtensionPoint<{ x: number }>({ id: "ext.point" });
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { extensionPoints: [pt] },
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: { extensionPoints: [pt] },
    });
    expect(() => createHost({ plugins: [a, b], source: emptySource() })).toThrow(
      /ExtensionPoint "ext.point" is contributed by both/,
    );
  });

  it("throws on duplicate SQL table name across plugins", async () => {
    const { pgTable, text } = await import("drizzle-orm/pg-core");
    const collide1 = pgTable("collide", { id: text("id").primaryKey() });
    const collide2 = pgTable("collide", { id: text("id").primaryKey() });
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { tables: { x: collide1 } },
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: { tables: { y: collide2 } },
    });
    expect(() => createHost({ plugins: [a, b], source: emptySource() })).toThrow(
      /table SQL name "collide"/,
    );
  });

  it("throws on duplicate audit channel", () => {
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { auditEmitters: ["shared.event"] },
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: { auditEmitters: ["shared.event"] },
    });
    expect(() => createHost({ plugins: [a, b], source: emptySource() })).toThrow(
      /audit channel "shared.event"/,
    );
  });

  it("throws when consumes references an unresolved ApiRef", () => {
    interface FooApi {
      foo(): void;
    }
    const ref = createApiRef<FooApi>({ id: "plugin.foo" });
    // Plugin b consumes ref, but no plugin contributes it.
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: {},
      consumes: [ref],
    });
    expect(() => createHost({ plugins: [b], source: emptySource() })).toThrow(
      /plugin "b" consumes ApiRef "plugin.foo" but no installed plugin contributes it/,
    );
  });

  it("resolves consumes when the contributing plugin is present", () => {
    interface FooApi {
      foo(): void;
    }
    const ref = createApiRef<FooApi>({ id: "plugin.foo" });
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { apiRefs: [ref] },
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: {},
      consumes: [ref],
    });
    const host = createHost({ plugins: [a, b], source: emptySource() });
    expect(host.consumerGraph.get("b")).toEqual(["a"]);
    expect(host.apiRefOwners.get("plugin.foo")).toBe("a");
  });

  it("throws on self-consume", () => {
    interface FooApi {
      foo(): void;
    }
    const ref = createApiRef<FooApi>({ id: "plugin.foo" });
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { apiRefs: [ref] },
      consumes: [ref],
    });
    expect(() => createHost({ plugins: [a], source: emptySource() })).toThrow(
      /consumes its own ApiRef/,
    );
  });

  it("throws when contributesTo references an unresolved point", () => {
    const pt = createExtensionPoint<{ x: number }>({ id: "ext.point" });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: { contributesTo: [pt] },
    });
    expect(() => createHost({ plugins: [b], source: emptySource() })).toThrow(
      /plugin "b" contributes to extensionPoint "ext.point" but no installed plugin declares it/,
    );
  });

  it("resolves contributesTo + builds the contributor graph", () => {
    const pt = createExtensionPoint<{ x: number }>({ id: "ext.point" });
    const owner = definePlugin({
      id: "owner",
      version: "1",
      contributes: { extensionPoints: [pt] },
    });
    const contributor = definePlugin({
      id: "contributor",
      version: "1",
      contributes: { contributesTo: [pt] },
    });
    const host = createHost({
      plugins: [owner, contributor],
      source: emptySource(),
    });
    expect(host.contributorGraph.get("contributor")).toEqual(["owner"]);
    expect(host.extensionPointOwners.get("ext.point")).toBe("owner");
  });

  it("throws on self-contributesTo (owner consuming its own point is implicit)", () => {
    const pt = createExtensionPoint<{ x: number }>({ id: "ext.point" });
    const owner = definePlugin({
      id: "owner",
      version: "1",
      contributes: {
        extensionPoints: [pt],
        contributesTo: [pt],
      },
    });
    expect(() => createHost({ plugins: [owner], source: emptySource() })).toThrow(
      /contributes to its own extensionPoint/,
    );
  });

  it("rejects null in plugins[] without crashing (defense-in-depth)", () => {
    expect(() =>
      createHost({
        plugins: [null as unknown as never],
        source: emptySource(),
      }),
    ).toThrow(/not a Plugin \(got null\)/);
  });

  it("rejects undefined in plugins[] without crashing", () => {
    expect(() =>
      createHost({
        plugins: [undefined as unknown as never],
        source: emptySource(),
      }),
    ).toThrow(/not a Plugin \(got undefined\)/);
  });

  it("rejects a primitive (string) in plugins[]", () => {
    expect(() =>
      createHost({
        plugins: ["i-am-a-string" as unknown as never],
        source: emptySource(),
      }),
    ).toThrow(/not a Plugin \(got string\)/);
  });

  it("rejects a handcrafted object with __plugin: true but missing id", () => {
    // Bypassing definePlugin via brand spoofing — createHost
    // must still catch malformed structure. Without these
    // shape guards, downstream code would do
    // pluginsById.has(undefined) and produce confusing
    // "duplicate plugin id" errors keyed on the string
    // "undefined".
    const handcrafted = {
      __plugin: true,
      version: "1",
      contributes: {},
    } as unknown as never;
    expect(() =>
      createHost({ plugins: [handcrafted], source: emptySource() }),
    ).toThrow(/missing or non-string id/);
  });

  it("rejects a handcrafted __plugin brand whose id contains '.' — re-applies definePlugin's dot-forbid (iter 38 adversarial follow-up)", () => {
    // Iter 33 added the dot-forbid grammar to definePlugin but
    // left the handcrafted-brand bypass path in createHost (iter
    // 22) un-tightened. A determined caller constructing a
    // __plugin: true object by hand could slip a dotted id (e.g.,
    // "real-plugin.evil") past the prefix-ownership defense set
    // (iters 24-26) — plugin "real-plugin" would still pass
    // startsWith("real-plugin.") for resources owned by the
    // handcrafted "real-plugin.evil". Re-apply the grammar
    // defensively at the brand path.
    const handcrafted = {
      __plugin: true,
      id: "dotted.id",
      version: "1",
      contributes: {},
    } as unknown as never;
    expect(() =>
      createHost({ plugins: [handcrafted], source: emptySource() }),
    ).toThrow(/id contains "\."/);
  });

  it("rejects a handcrafted object with __plugin: true but malformed contributes", () => {
    const handcrafted = {
      __plugin: true,
      id: "weird",
      version: "1",
      contributes: "not-an-object",
    } as unknown as never;
    expect(() =>
      createHost({ plugins: [handcrafted], source: emptySource() }),
    ).toThrow(/missing or malformed contributes/);
  });

  it("rejects a non-Plugin value with a useful message", () => {
    const rawObject = { id: "x", version: "1", contributes: {} };
    expect(() =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      createHost({ plugins: [rawObject as any], source: emptySource() }),
    ).toThrow(/is not a Plugin/);
  });

  it("throws when a defineModule's `extends` references a missing host plugin (external P1)", () => {
    // The external review caught: createHost never validated
    // the module's `extends` field. A module could declare it
    // extends a host that wasn't installed and still enter
    // the system.
    const orphanModule = defineModule({
      id: "orphan-module",
      extends: "missing-host",
      version: "1.0.0",
      contributes: {},
    });
    const otherPlugin = definePlugin({
      id: "unrelated",
      version: "1",
      contributes: {},
    });
    expect(() =>
      createHost({
        plugins: [orphanModule, otherPlugin],
        source: emptySource(),
      }),
    ).toThrow(
      /module "orphan-module" declares extends: "missing-host" but no installed plugin has that id/,
    );
  });

  it("accepts a defineModule when the extends target IS installed", () => {
    const hostP = definePlugin({
      id: "the-host",
      version: "1.0.0",
      contributes: {},
    });
    const mod = defineModule({
      id: "the-host-module-feature",
      extends: "the-host",
      version: "1.0.0",
      contributes: {},
    });
    const host = createHost({
      plugins: [hostP, mod],
      source: emptySource(),
    });
    expect(host.plugins).toHaveLength(2);
  });

  it("throws when a module declares extends to itself", () => {
    const self = defineModule({
      id: "self-extending",
      extends: "self-extending",
      version: "1.0.0",
      contributes: {},
    });
    expect(() =>
      createHost({ plugins: [self], source: emptySource() }),
    ).toThrow(/a module cannot extend itself/);
  });

  it("rejects a module whose contributesTo targets a point NOT owned by its extends-host (Backstage gap #1)", () => {
    // Module anchoring: defineModule({ extends: X }) means "I am
    // a dependent of plugin X." Its contributesTo must target X's
    // extension points. A module that extends X but contributes
    // to Y's extension point is structurally a top-level plugin,
    // not a module.
    interface R {
      kind: string;
    }
    const ptOfY = createExtensionPoint<R>({ id: "y.renderers" });
    const x = definePlugin({
      id: "x-host",
      version: "1",
      contributes: {},
    });
    const y = definePlugin({
      id: "y-other-host",
      version: "1",
      contributes: { extensionPoints: [ptOfY] },
    });
    const wrongModule = defineModule({
      id: "x-host-module-wrong",
      extends: "x-host",
      version: "1",
      contributes: { contributesTo: [ptOfY] }, // owned by y, not x
    });
    expect(() =>
      createHost({
        plugins: [x, y, wrongModule],
        source: emptySource(),
      }),
    ).toThrow(
      /module "x-host-module-wrong".*contributes to extension point "y\.renderers" owned by "y-other-host".*module's contributesTo must target extension points owned by its declared extends-host/s,
    );
  });

  it("accepts a module that contributes to its own extends-host's point", () => {
    interface R {
      kind: string;
    }
    const ptOfHost = createExtensionPoint<R>({ id: "host.renderers" });
    const host = definePlugin({
      id: "real-host",
      version: "1",
      contributes: { extensionPoints: [ptOfHost] },
    });
    const mod = defineModule({
      id: "real-host-module-feature",
      extends: "real-host",
      version: "1",
      contributes: { contributesTo: [ptOfHost] },
    });
    const validated = createHost({
      plugins: [host, mod],
      source: emptySource(),
    });
    expect(validated.plugins).toHaveLength(2);
  });

  it("reports MULTIPLE violations at once, not one at a time", () => {
    const a = definePlugin({ id: "x", version: "1", contributes: {} });
    const dup = definePlugin({ id: "x", version: "1", contributes: {} });
    const c = definePlugin({
      id: "c",
      version: "1",
      contributes: { auditEmitters: ["chan.a"] },
    });
    const d = definePlugin({
      id: "d",
      version: "1",
      contributes: { auditEmitters: ["chan.a"] },
    });

    try {
      createHost({ plugins: [a, dup, c, d], source: emptySource() });
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(HostValidationError);
      expect((err as HostValidationError).violations.length).toBeGreaterThanOrEqual(2);
    }
  });
});
