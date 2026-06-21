import { describe, expect, it } from "vitest";
import {
  c,
  createApiRef,
  createExtensionPoint,
  definePlugin,
} from "@plugin/core";
import { activate } from "./activate.js";
import { createHost } from "./createHost.js";
import { InMemorySource } from "./inMemorySource.js";

const emptySource = () => new InMemorySource();

describe("activate — Phase 2 activation", () => {
  it("calls activate() on every plugin exactly once", async () => {
    const called: string[] = [];
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: {},
      activate: (ctx) => {
        called.push(ctx.pluginMetadata.getId());
      },
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: {},
      activate: (ctx) => {
        called.push(ctx.pluginMetadata.getId());
      },
    });
    const host = createHost({ plugins: [a, b], source: emptySource() });
    const instance = await activate(host);
    expect(called.sort()).toEqual(["a", "b"]);
    expect(instance.activationOrder.length).toBe(2);
  });

  it("activates ApiRef owners before consumers", async () => {
    interface FooApi {
      foo(): string;
    }
    const ref = createApiRef<FooApi>({ id: "plugin.foo" });
    const called: string[] = [];
    const owner = definePlugin({
      id: "owner",
      version: "1",
      contributes: { apiRefs: [ref] },
      activate: (ctx) => {
        called.push("owner");
        ctx.api.register(ref, { foo: () => "hi" });
      },
    });
    const consumer = definePlugin({
      id: "consumer",
      version: "1",
      contributes: {},
      consumes: [ref],
      activate: (ctx) => {
        called.push("consumer");
        const api = ctx.api.get(ref);
        expect(api.foo()).toBe("hi");
      },
    });
    const host = createHost({
      // Intentionally pass consumer FIRST to verify activation order doesn't
      // just follow plugins[] order.
      plugins: [consumer, owner],
      source: emptySource(),
    });
    await activate(host);
    expect(called).toEqual(["owner", "consumer"]);
  });

  it("DOES NOT guarantee contributor-before-owner ordering when ids sort owner-first (external P1 #3 — pinning real contract)", async () => {
    // The original "contributors activate before owners" test
    // passed only because "contributor" sorts before "owner"
    // alphabetically. The activation order is determined by
    // topologicalSort on the `consumes` graph; contributesTo
    // creates NO ordering edge (intentional, to avoid cycles
    // with plugin-consumer's bidirectional shape). Without an
    // ordering edge, plugins activate in stable id order — so
    // if the owner's id sorts FIRST, it activates first.
    //
    // This test pins the actual contract: owners CANNOT
    // assume contributions are present during their own
    // activate(). The post-activation registry is the only
    // place to read the complete contribution set.
    interface Renderer {
      kind: string;
    }
    const pt = createExtensionPoint<Renderer>({ id: "ext.order" });
    const called: string[] = [];
    // Names chosen so OWNER sorts before CONTRIBUTOR.
    const owner = definePlugin({
      id: "a-owner",
      version: "1",
      contributes: { extensionPoints: [pt] },
      activate: (ctx) => {
        called.push("a-owner");
        // Owner consume during its own activate sees ONLY
        // contributions from plugins that already ran. Here the
        // contributor hasn't run yet → empty set.
        const items = ctx.extensionPoints.consume(pt);
        expect(items).toHaveLength(0);
      },
    });
    const contributor = definePlugin({
      id: "z-contributor",
      version: "1",
      contributes: { contributesTo: [pt] },
      activate: (ctx) => {
        called.push("z-contributor");
        ctx.extensionPoints.contribute(pt, { kind: "late-renderer" });
      },
    });
    const host = createHost({
      plugins: [owner, contributor],
      source: emptySource(),
    });
    const instance = await activate(host);
    expect(called).toEqual(["a-owner", "z-contributor"]);

    // The POST-ACTIVATION contract: after every plugin has
    // activated, the extensionPointRegistry holds the full set.
    // Owners that need the complete set MUST read here, NOT in
    // their own activate() body.
    const all = instance.extensionPointRegistry.consume<Renderer>(pt);
    expect(all).toEqual([{ kind: "late-renderer" }]);
  });

  it("activates ExtensionPoint contributors before owners WHEN ids happen to sort that way (no ordering guarantee)", async () => {
    interface Renderer {
      kind: string;
    }
    const pt = createExtensionPoint<Renderer>({ id: "ext.point" });
    const called: string[] = [];
    const owner = definePlugin({
      id: "owner",
      version: "1",
      contributes: { extensionPoints: [pt] },
      activate: (ctx) => {
        called.push("owner");
        const items = ctx.extensionPoints.consume(pt);
        // contributor activated first → its item is here
        expect(items).toHaveLength(1);
        expect(items[0]?.kind).toBe("plugin-a-renderer");
      },
    });
    const contributor = definePlugin({
      id: "contributor",
      version: "1",
      contributes: { contributesTo: [pt] },
      activate: (ctx) => {
        called.push("contributor");
        ctx.extensionPoints.contribute(pt, { kind: "plugin-a-renderer" });
      },
    });
    const host = createHost({
      plugins: [owner, contributor],
      source: emptySource(),
    });
    await activate(host);
    expect(called).toEqual(["contributor", "owner"]);
  });

  it("detects an activation cycle and throws", async () => {
    interface A {
      a(): void;
    }
    interface B {
      b(): void;
    }
    const refA = createApiRef<A>({ id: "plugin.a" });
    const refB = createApiRef<B>({ id: "plugin.b" });
    // A consumes B's ref AND B consumes A's ref → cycle.
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { apiRefs: [refA] },
      consumes: [refB],
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: { apiRefs: [refB] },
      consumes: [refA],
    });
    const host = createHost({ plugins: [a, b], source: emptySource() });
    await expect(activate(host)).rejects.toThrow(/cycle detected/);
  });

  it("rejects ApiRef.register for an unowned ref", async () => {
    interface FooApi {
      foo(): void;
    }
    const ownRef = createApiRef<FooApi>({ id: "plugin.foo" });
    const otherRef = createApiRef<FooApi>({ id: "plugin.other" });
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { apiRefs: [ownRef] },
      activate: (ctx) => {
        // tries to register OTHER's ref — should throw
        ctx.api.register(otherRef, { foo: () => {} });
      },
    });
    const host = createHost({ plugins: [a], source: emptySource() });
    await expect(activate(host)).rejects.toThrow(/does not own/);
  });

  it("rejects ApiRef.get for a non-declared ref", async () => {
    interface FooApi {
      foo(): void;
    }
    const ref = createApiRef<FooApi>({ id: "plugin.foo" });
    const provider = definePlugin({
      id: "provider",
      version: "1",
      contributes: { apiRefs: [ref] },
      activate: (ctx) => {
        ctx.api.register(ref, { foo: () => {} });
      },
    });
    // Doesn't declare consumes: [ref] but tries to .get() it.
    const sneaky = definePlugin({
      id: "sneaky",
      version: "1",
      contributes: {},
      activate: (ctx) => {
        ctx.api.get(ref);
      },
    });
    const host = createHost({
      plugins: [provider, sneaky],
      source: emptySource(),
    });
    await expect(activate(host)).rejects.toThrow(/without declaring it in consumes/);
  });

  it("rejects ExtensionPoint.contribute for a non-declared point", async () => {
    interface Renderer {
      kind: string;
    }
    const pt = createExtensionPoint<Renderer>({ id: "ext.point" });
    const owner = definePlugin({
      id: "owner",
      version: "1",
      contributes: { extensionPoints: [pt] },
    });
    const sneaky = definePlugin({
      id: "sneaky",
      version: "1",
      contributes: {},
      activate: (ctx) => {
        // Did not declare contributesTo: [pt]
        ctx.extensionPoints.contribute(pt, { kind: "rogue" });
      },
    });
    const host = createHost({
      plugins: [owner, sneaky],
      source: emptySource(),
    });
    await expect(activate(host)).rejects.toThrow(/without declaring it in contributesTo/);
  });

  it("shutdown hooks fire in reverse activation order, error-isolated", async () => {
    const events: string[] = [];
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: {},
      activate: (ctx) => {
        ctx.lifecycle.addShutdownHook(() => {
          events.push("a-shutdown");
        });
      },
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: {},
      activate: (ctx) => {
        ctx.lifecycle.addShutdownHook(() => {
          events.push("b-shutdown");
          throw new Error("b's hook throws");
        });
      },
    });
    const c = definePlugin({
      id: "c",
      version: "1",
      contributes: {},
      activate: (ctx) => {
        ctx.lifecycle.addShutdownHook(() => {
          events.push("c-shutdown");
        });
      },
    });
    const host = createHost({ plugins: [a, b, c], source: emptySource() });
    const instance = await activate(host);
    await instance.shutdown();
    // reverse activation order: c → b (throws but isolated) → a
    expect(events).toEqual(["c-shutdown", "b-shutdown", "a-shutdown"]);
  });

  it("plugin with no activate() function is fine", async () => {
    const a = definePlugin({ id: "a", version: "1", contributes: {} });
    const host = createHost({ plugins: [a], source: emptySource() });
    const instance = await activate(host);
    expect(instance.activationOrder).toEqual(["a"]);
  });

  it("config.get returns the plugin's scoped section value", async () => {
    let captured: unknown;
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: {
        sections: {
          gates: c.object({ severity: c.string() }),
        },
      },
      activate: (ctx) => {
        captured = ctx.config.get("gates");
      },
    });
    const source = new InMemorySource([
      ["L", { gates: { severity: "block" } }],
    ]);
    const host = createHost({ plugins: [a], source });
    await activate(host);
    expect(captured).toEqual({ severity: "block" });
  });

  it("config.get throws when accessing a non-owned section", async () => {
    let captured: Error | undefined;
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: {
        sections: { mine: c.object({ x: c.string().optional() }) },
      },
      activate: (ctx) => {
        try {
          ctx.config.get("not-mine");
        } catch (e) {
          captured = e as Error;
        }
      },
    });
    const host = createHost({ plugins: [a], source: emptySource() });
    await activate(host);
    expect(captured?.message).toMatch(/is not in this plugin's contributes\.sections/);
  });

  it("auditor.createEvent throws on undeclared eventId when emitters were declared", async () => {
    let captured: Error | undefined;
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { auditEmitters: ["a.declared"] },
      activate: (ctx) => {
        try {
          ctx.auditor.createEvent({ eventId: "a.undeclared" });
        } catch (e) {
          captured = e as Error;
        }
      },
    });
    const host = createHost({ plugins: [a], source: emptySource() });
    await activate(host);
    expect(captured?.message).toMatch(/was not declared in contributes\.auditEmitters/);
  });

  it("auditor.createEvent records a begin row when called for a declared event", async () => {
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { auditEmitters: ["a.declared"] },
      activate: (ctx) => {
        ctx.auditor.createEvent({ eventId: "a.declared" });
      },
    });
    const host = createHost({ plugins: [a], source: emptySource() });
    const instance = await activate(host);
    const records = instance.auditor.writer.drain();
    expect(records).toHaveLength(1);
    expect(records[0]?.outcome).toBe("begin");
    expect(records[0]?.eventId).toBe("a.declared");
  });

  it("db.client throws when no dbClient option is passed to activate", async () => {
    let captured: Error | undefined;
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: {},
      activate: (ctx) => {
        try {
          ctx.db.client();
        } catch (e) {
          captured = e as Error;
        }
      },
    });
    const host = createHost({ plugins: [a], source: emptySource() });
    await activate(host);
    expect(captured?.message).toMatch(/pass options.dbClient/);
  });

  it("db.client returns the injected client when activate is given dbClient", async () => {
    let captured: unknown;
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: {},
      activate: (ctx) => {
        captured = ctx.db.client();
      },
    });
    const host = createHost({ plugins: [a], source: emptySource() });
    const sentinel = { brand: "test-db-client" };
    await activate(host, { dbClient: sentinel });
    expect(captured).toBe(sentinel);
  });

  it("ctx.db.tables is plugin-scoped — plugin A cannot reach plugin B's tables via ctx.db.tables (iter 26: defense set completion)", async () => {
    // Companion to iter 24 (realtime topic scoping) and iter 25
    // (state-machine spawn scoping). The "speak as another plugin"
    // defense set requires every ctx surface that exposes named
    // resources to scope to the calling plugin.
    //
    // makeDbContext relies on tableRegistry.forPlugin(pluginId) to
    // produce its scopedTables record. This test pins the contract
    // by asserting plugin A's ctx.db.tables contains ONLY A's
    // tables and not B's — even when both plugins declare tables
    // with the SAME localName (collision in keyspace; isolation
    // by registry).
    const { pgTable, text } = await import("drizzle-orm/pg-core");
    // Distinct SQL names (TableRegistry rejects SQL-name collisions);
    // identical localName so the test proves scoping prevents A
    // from seeing B's table even when its bag key would match.
    const aPrivate = pgTable("a_private", { id: text("id").primaryKey() });
    const bPrivate = pgTable("b_private", { id: text("id").primaryKey() });
    let aTablesSeen: readonly string[] = [];
    let bTablesSeen: readonly string[] = [];
    let aPrivateRef: unknown;
    let bPrivateRef: unknown;
    let aTablesFrozen = false;

    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { tables: { secret: aPrivate } },
      activate: (ctx) => {
        aTablesSeen = Object.keys(ctx.db.tables);
        aPrivateRef = ctx.db.tables.secret;
        aTablesFrozen = Object.isFrozen(ctx.db.tables);
      },
    });
    const b = definePlugin({
      id: "b",
      version: "1",
      contributes: { tables: { secret: bPrivate } },
      activate: (ctx) => {
        bTablesSeen = Object.keys(ctx.db.tables);
        bPrivateRef = ctx.db.tables.secret;
      },
    });
    const host = createHost({ plugins: [a, b], source: emptySource() });
    await activate(host);

    // Each plugin sees exactly one entry under its own bag key.
    expect(aTablesSeen).toEqual(["secret"]);
    expect(bTablesSeen).toEqual(["secret"]);
    // The `secret` ref each plugin gets is its OWN table, not
    // the other plugin's — collision in localName does not collapse
    // them into one shared entry.
    expect(aPrivateRef).toBe(aPrivate);
    expect(bPrivateRef).toBe(bPrivate);
    expect(aPrivateRef).not.toBe(bPrivate);
    expect(bPrivateRef).not.toBe(aPrivate);
    // Frozen record: a plugin cannot mutate the scoped table bag
    // to inject a reference to a sibling's table.
    expect(aTablesFrozen).toBe(true);
  });

  it("ctx.db.tables refuses runtime mutation — frozen record rejects key insertion (iter 26 defense pin)", async () => {
    // Even if a plugin tries to inject a fabricated table reference
    // into its own ctx.db.tables (e.g., to alias a known SQL name
    // from another plugin and then call ctx.db.client() against it),
    // the frozen record refuses the write in strict mode. This test
    // runs under Vitest which is strict by default — assignment to
    // a frozen object throws TypeError.
    const { pgTable, text } = await import("drizzle-orm/pg-core");
    const own = pgTable("own_table", { id: text("id").primaryKey() });
    let injectionThrew = false;
    const a = definePlugin({
      id: "a",
      version: "1",
      contributes: { tables: { own } },
      activate: (ctx) => {
        try {
          (ctx.db.tables as Record<string, unknown>).rogue = {
            brand: "fake-table",
          };
        } catch {
          injectionThrew = true;
        }
      },
    });
    const host = createHost({ plugins: [a], source: emptySource() });
    await activate(host);
    expect(injectionThrew).toBe(true);
  });

  it("ctx.api.getOptional(ref) requires the ref to be declared in consumes:[] (external P2 #4)", async () => {
    // Before the fix, getOptional skipped the consumes check —
    // a plugin could probe ANY registered api at runtime
    // without declaring the dependency, making optional deps
    // invisible to the contribution graph + activation order.
    interface FooApi {
      foo(): string;
    }
    const fooRef = createApiRef<FooApi>({ id: "test.foo" });
    const provider = definePlugin({
      id: "provider",
      version: "1",
      contributes: { apiRefs: [fooRef] },
      activate: (ctx) => {
        ctx.api.register(fooRef, { foo: () => "x" });
      },
    });
    const undeclaredConsumer = definePlugin({
      id: "undeclared",
      version: "1",
      contributes: {},
      // NO consumes:[fooRef] declared.
      activate: (ctx) => {
        expect(() => ctx.api.getOptional(fooRef)).toThrow(
          /getOptional\("test\.foo"\) without declaring it in consumes/,
        );
      },
    });
    const host = createHost({
      plugins: [provider, undeclaredConsumer],
      source: emptySource(),
    });
    await activate(host);
  });

  it("ctx.api.getOptional(ref) returns the impl when declared AND registered", async () => {
    interface BarApi {
      bar(): number;
    }
    const barRef = createApiRef<BarApi>({ id: "test.bar" });
    const provider = definePlugin({
      id: "p-provider",
      version: "1",
      contributes: { apiRefs: [barRef] },
      activate: (ctx) => {
        ctx.api.register(barRef, { bar: () => 42 });
      },
    });
    let observed: number | undefined;
    const consumer = definePlugin({
      id: "q-consumer",
      version: "1",
      contributes: {},
      consumes: [barRef],
      activate: (ctx) => {
        observed = ctx.api.getOptional(barRef)?.bar();
      },
    });
    const host = createHost({
      plugins: [provider, consumer],
      source: emptySource(),
    });
    await activate(host);
    expect(observed).toBe(42);
  });

  it("ctx.api.getOptional(ref) returns undefined when declared but NOT registered", async () => {
    interface BazApi {
      baz(): boolean;
    }
    const bazRef = createApiRef<BazApi>({ id: "test.baz" });
    let observed: BazApi | undefined = { baz: () => true };
    const consumer = definePlugin({
      id: "lonely-consumer",
      version: "1",
      contributes: {},
      consumes: [bazRef],
      activate: (ctx) => {
        observed = ctx.api.getOptional(bazRef);
      },
    });
    // The provider for bazRef is NOT in the plugin list. But
    // because the consumer declares its dep, the graph should
    // surface the unresolved consumes BEFORE activation. So
    // createHost should throw before we get to getOptional.
    expect(() =>
      createHost({ plugins: [consumer], source: emptySource() }),
    ).toThrow(/consumes ApiRef "test\.baz" but no installed plugin/);
    // observed kept its initial value because createHost threw.
    expect(observed?.baz()).toBe(true);
  });

  it("optionalConsumes: provider plugin absent → boot succeeds; getOptional returns undefined (external review #3 P2 #4)", async () => {
    // The contract `optionalConsumes` fixes: a genuinely optional
    // dep where the PROVIDER PLUGIN may be entirely absent from
    // the installed set. Previously only `consumes` existed and
    // createHost halted boot on any absent provider — so
    // `getOptional` could only return undefined when the owner
    // existed but skipped registration. After this fix:
    //   - consumes:    provider plugin MUST exist (existing behavior)
    //   - optionalConsumes: provider plugin MAY be absent → boot
    //                       succeeds, getOptional returns undefined
    interface QuxApi {
      qux(): string;
    }
    const quxRef = createApiRef<QuxApi>({ id: "test.qux" });
    let observed: QuxApi | undefined = { qux: () => "sentinel" };
    const consumer = definePlugin({
      id: "opt-consumer",
      version: "1",
      contributes: {},
      optionalConsumes: [quxRef],
      activate: (ctx) => {
        observed = ctx.api.getOptional(quxRef);
      },
    });
    // No provider in the plugin list — boot must NOT throw.
    const host = createHost({ plugins: [consumer], source: emptySource() });
    await activate(host);
    expect(observed).toBeUndefined();
  });

  it("optionalConsumes: provider plugin present → activates before consumer; getOptional returns the impl (external review #3 P2 #4)", async () => {
    // Same plugin set as above but with the optional provider
    // present. The optional edge participates in activation
    // ordering — provider runs first, registers its impl, then
    // consumer's getOptional resolves to the impl.
    interface QuxApi {
      qux(): string;
    }
    const quxRef = createApiRef<QuxApi>({ id: "test.qux2" });
    const order: string[] = [];
    const provider = definePlugin({
      id: "opt-provider",
      version: "1",
      contributes: { apiRefs: [quxRef] },
      activate: (ctx) => {
        order.push("provider");
        ctx.api.register(quxRef, { qux: () => "from-provider" });
      },
    });
    let observed: string | undefined;
    const consumer = definePlugin({
      id: "opt-consumer-2",
      version: "1",
      contributes: {},
      optionalConsumes: [quxRef],
      activate: (ctx) => {
        order.push("consumer");
        observed = ctx.api.getOptional(quxRef)?.qux();
      },
    });
    const host = createHost({
      plugins: [provider, consumer],
      source: emptySource(),
    });
    await activate(host);
    expect(observed).toBe("from-provider");
    expect(order).toEqual(["provider", "consumer"]);
  });

  it("action.deps requiring a ref that's in optionalConsumes → specific authoring-error pointing to the right remediation (iter 44)", async () => {
    // action.deps is the REQUIRED-impl seam (ctx.deps.X is resolved
    // via apiRegistry.get which throws on miss). optionalConsumes
    // is the may-be-absent seam. Mixing them is an authoring bug:
    // the dep MUST be present at call time, so the ref belongs in
    // consumes:[]. Pin the specific error message that calls out
    // both alternatives (move to consumes:[] OR use
    // ctx.api.getOptional inside the handler).
    interface QuxApi {
      qux(): string;
    }
    const quxRef = createApiRef<QuxApi>({ id: "iter44.qux" });
    const provider = definePlugin({
      id: "qux-provider",
      version: "1",
      contributes: { apiRefs: [quxRef] },
      activate: (ctx) => {
        ctx.api.register(quxRef, { qux: () => "ok" });
      },
    });
    // Consumer declares quxRef in optionalConsumes but uses it as
    // a required dep on its server action. Should throw at activate
    // time with the specific message.
    const { defineServerAction } = await import("@plugin/core");
    const consumer = definePlugin({
      id: "qux-consumer",
      version: "1",
      contributes: {
        serverActions: {
          act: defineServerAction({
            name: "act",
            policy: { kind: "open" as const, reason: "iter 44 test" },
            targetShape: {},
            deps: { qux: quxRef },
            validateInput: () => undefined,
            handler: async () => "ok",
          }),
        },
      },
      optionalConsumes: [quxRef],
    });
    const host = createHost({
      plugins: [provider, consumer],
      source: emptySource(),
    });
    await expect(activate(host)).rejects.toThrow(
      /that ref is in the plugin's optionalConsumes:\[\], not consumes:\[\]/,
    );
    // The error names BOTH remediation paths so the author knows
    // what to do.
    await expect(activate(host)).rejects.toThrow(
      /move the ref to consumes:\[\]/,
    );
    await expect(activate(host)).rejects.toThrow(/ctx\.api\.getOptional/);
  });

  it("optionalConsumes: rejects self-cycle (a plugin optionally consuming its own apiRef) (iter 39)", async () => {
    // The cycle-detection code path in createHost (added with the
    // optionalConsumes edge, iter 35) was untested. Pin the
    // rejection: a plugin that owns ApiRef X and lists X in its
    // own optionalConsumes is a length-1 cycle the topo sort
    // cannot resolve. createHost surfaces it as a manifest-level
    // violation before activation.
    interface SelfApi {
      x(): void;
    }
    const selfRef = createApiRef<SelfApi>({ id: "iter39.self" });
    const selfish = definePlugin({
      id: "selfish",
      version: "1",
      contributes: { apiRefs: [selfRef] },
      optionalConsumes: [selfRef],
    });
    expect(() =>
      createHost({ plugins: [selfish], source: emptySource() }),
    ).toThrow(/optionally consumes its own ApiRef "iter39\.self"/);
  });

  it("optionalConsumes: two-plugin cycle via optional edges in both directions still gets caught (iter 39)", async () => {
    // Cycle through optional edges. Even though "optional" means
    // the provider may be absent, when BOTH are present they
    // create real ordering edges. Topo sort detects the cycle and
    // boot halts with a cycle error.
    interface ApiA {
      a(): void;
    }
    interface ApiB {
      b(): void;
    }
    const refA = createApiRef<ApiA>({ id: "iter39.cycA" });
    const refB = createApiRef<ApiB>({ id: "iter39.cycB" });
    const a = definePlugin({
      id: "cyc-a",
      version: "1",
      contributes: { apiRefs: [refA] },
      optionalConsumes: [refB],
    });
    const b = definePlugin({
      id: "cyc-b",
      version: "1",
      contributes: { apiRefs: [refB] },
      optionalConsumes: [refA],
    });
    // createHost (Phase 1) doesn't run topo sort; the cycle
    // surfaces at activate() time when computeActivationOrder
    // runs. Both plugins present → both optionalConsumes edges
    // resolve → cycle.
    const host = createHost({ plugins: [a, b], source: emptySource() });
    await expect(activate(host)).rejects.toThrow(/cycle/i);
  });

  it("optionalConsumes + consumes for the same ref → boot halts with an authoring-error violation (external review #3 P2 #4)", async () => {
    // The contract is mutually exclusive: either required-and-
    // present (consumes) or optional-may-be-absent (optionalConsumes).
    // Listing the same ref in both is incoherent — createHost
    // surfaces it as a manifest-level violation.
    interface DualApi {
      dual(): number;
    }
    const dualRef = createApiRef<DualApi>({ id: "test.dual" });
    const provider = definePlugin({
      id: "dual-provider",
      version: "1",
      contributes: { apiRefs: [dualRef] },
    });
    const ambiguousConsumer = definePlugin({
      id: "dual-consumer",
      version: "1",
      contributes: {},
      consumes: [dualRef],
      optionalConsumes: [dualRef],
    });
    expect(() =>
      createHost({
        plugins: [provider, ambiguousConsumer],
        source: emptySource(),
      }),
    ).toThrow(/BOTH consumes and optionalConsumes/);
  });
});
