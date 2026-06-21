import { describe, expect, it } from "vitest";
import { definePlugin } from "./definePlugin.js";
import type { PluginManifest } from "./types.js";

describe("definePlugin", () => {
  it("returns the manifest with the __plugin brand", () => {
    const p = definePlugin({
      id: "test",
      version: "1.0.0",
      contributes: {},
    });
    expect(p.id).toBe("test");
    expect(p.version).toBe("1.0.0");
    expect(p.__plugin).toBe(true);
  });

  it("freezes the returned value (manifest fields immutable)", () => {
    const p = definePlugin({
      id: "test",
      version: "1.0.0",
      contributes: {},
    });
    expect(Object.isFrozen(p)).toBe(true);
    expect(Object.isFrozen(p.contributes)).toBe(true);
    expect(() => {
      // Cast through unknown to bypass readonly typing; runtime mutation
      // in strict mode should still throw on a frozen object.
      (p as unknown as { id: string }).id = "other";
    }).toThrow();
  });

  it("deep-freezes contributes arrays — post-validation push() throws (anti-tamper)", () => {
    // External review P1: definePlugin used to shallow-freeze
    // only the manifest + the contributes record. Arrays
    // inside contributes (apiRefs, serverActions, etc.) were
    // mutable references → code holding a reference to the
    // plugin could push a new entry AFTER createHost validated
    // the graph, sneaking a contribution past the validator.
    //
    // Now: every array container inside contributes is frozen.
    const p = definePlugin({
      id: "freeze-arrays",
      version: "1.0.0",
      contributes: {
        permissions: ["test:edit"],
        auditEmitters: ["test.x"],
      },
    });
    expect(Object.isFrozen(p.contributes.permissions)).toBe(true);
    expect(Object.isFrozen(p.contributes.auditEmitters)).toBe(true);
    expect(() => {
      (p.contributes.permissions as unknown as string[]).push("evil:perm");
    }).toThrow();
    expect(() => {
      (p.contributes.auditEmitters as unknown as string[]).push(
        "evil.channel",
      );
    }).toThrow();
  });

  it("deep-freezes accessControl subarrays so policies cannot be added post-validation", () => {
    // The most security-sensitive surface: a post-validation
    // push to accessControl.policies would inject an
    // un-validated policy. Now frozen.
    const p = definePlugin({
      id: "freeze-ac",
      version: "1.0.0",
      contributes: {
        accessControl: {
          nodeKinds: [{ id: "person" }],
          predicates: [
            { id: "X", subjectKind: "person", objectKind: "person" },
          ],
          policies: [{ id: "test.act", requires: { role: "x" } }],
        },
      },
    });
    expect(Object.isFrozen(p.contributes.accessControl)).toBe(true);
    expect(Object.isFrozen(p.contributes.accessControl?.policies)).toBe(true);
    expect(Object.isFrozen(p.contributes.accessControl?.predicates)).toBe(
      true,
    );
    expect(Object.isFrozen(p.contributes.accessControl?.nodeKinds)).toBe(true);
    expect(() => {
      (p.contributes.accessControl?.policies as unknown as unknown[])?.push({
        id: "evil.policy",
        requires: { role: "anyone" },
      });
    }).toThrow();
    expect(() => {
      (
        p.contributes.accessControl?.predicates as unknown as unknown[]
      )?.push({
        id: "evil.predicate",
        subjectKind: "x",
        objectKind: "x",
      });
    }).toThrow();
  });

  it("deep-freezes individual accessControl entries so a policy's requires cannot be swapped after definition", () => {
    // Adversarial probe: even if the array is frozen, can an
    // in-place mutation of an existing entry's `requires`
    // tree slip past? Each entry is now frozen too.
    const p = definePlugin({
      id: "freeze-ac-items",
      version: "1.0.0",
      contributes: {
        accessControl: {
          policies: [
            {
              id: "test.act",
              requires: { role: "case_manager" },
            },
          ],
        },
      },
    });
    const policy = p.contributes.accessControl?.policies?.[0];
    expect(policy).toBeDefined();
    expect(Object.isFrozen(policy)).toBe(true);
    expect(() => {
      (policy as unknown as { id: string }).id = "renamed.id";
    }).toThrow();
  });

  it("freezes the contributes RECORD fields so a new serverActions key cannot be added post-validation", () => {
    const p = definePlugin({
      id: "freeze-records",
      version: "1.0.0",
      contributes: {
        serverActions: {},
      },
    });
    expect(Object.isFrozen(p.contributes.serverActions)).toBe(true);
    expect(() => {
      (p.contributes.serverActions as unknown as Record<string, unknown>)[
        "evil"
      ] = { not: "an-action" };
    }).toThrow();
  });

  it("freezes the consumes array", () => {
    const refA = { id: "ref-a" } as never;
    const p = definePlugin({
      id: "freeze-consumes",
      version: "1.0.0",
      contributes: {},
      consumes: [refA],
    });
    expect(Object.isFrozen(p.consumes)).toBe(true);
    expect(() => {
      (p.consumes as unknown as unknown[])?.push({ id: "ref-b" });
    }).toThrow();
  });

  it("freezes the optionalConsumes array (iter 47 parallel pin to consumes-freeze)", () => {
    // External review #3 P2 #4 added optionalConsumes as a new
    // manifest edge (iter 35). The freeze logic in definePlugin
    // wraps it the same way as consumes, but no test pinned the
    // contract. Without this pin, a regression that dropped the
    // optionalConsumes freeze pass would let callers mutate the
    // dependency graph post-validation — same hazard as the
    // consumes-array mutation that iter 22 originally closed.
    const refA = { id: "opt-ref-a" } as never;
    const p = definePlugin({
      id: "freeze-optional-consumes",
      version: "1.0.0",
      contributes: {},
      optionalConsumes: [refA],
    });
    expect(Object.isFrozen(p.optionalConsumes)).toBe(true);
    expect(() => {
      (p.optionalConsumes as unknown as unknown[])?.push({ id: "opt-ref-b" });
    }).toThrow();
  });

  it("preserves the contributes shape verbatim", () => {
    const p = definePlugin({
      id: "test",
      version: "1.0.0",
      contributes: {
        permissions: ["test:edit", "test:view"],
        auditEmitters: ["test.created", "test.updated"],
      },
    });
    expect(p.contributes.permissions).toEqual(["test:edit", "test:view"]);
    expect(p.contributes.auditEmitters).toEqual([
      "test.created",
      "test.updated",
    ]);
  });

  it("accepts a minimal manifest (only required fields)", () => {
    const p = definePlugin({
      id: "minimal",
      version: "0.0.1",
      contributes: {},
    });
    expect(p.contributes).toEqual({});
    expect(p.activate).toBeUndefined();
    expect(p.consumes).toBeUndefined();
  });

  it("accepts an activate function but does not call it", () => {
    let called = false;
    const p = definePlugin({
      id: "with-activate",
      version: "1.0.0",
      contributes: {},
      activate: () => {
        called = true;
      },
    });
    expect(p.activate).toBeDefined();
    expect(called).toBe(false); // activate is invoked by the host, not by definePlugin
  });

  it("rejects missing or empty id", () => {
    expect(() =>
      definePlugin({ version: "1.0.0", contributes: {} } as PluginManifest),
    ).toThrow(/id/);
    expect(() =>
      definePlugin({ id: "", version: "1.0.0", contributes: {} }),
    ).toThrow(/id/);
  });

  it("rejects plugin id containing '.' — the dot is reserved as the qualified-name separator (external review #3 P1 #2)", () => {
    // External review #3 P1 #2: per-call scope checks in
    // ServerActionRegistry use `name.startsWith("${callerPluginId}.")`
    // to gate cross-plugin access to realtime topics + state-machine
    // names. If a plugin id can contain a dot, plugin `a` would pass
    // the prefix check for resources owned by plugin `a.b` —
    // attempting to publish to topic `a.b.topic` would succeed even
    // though plugin `a.b` (not `a`) is the owner. Reserving the dot
    // for the separator closes this ambiguity at the only point
    // that matters — registration.
    expect(() =>
      definePlugin({ id: "a.b", version: "1.0.0", contributes: {} }),
    ).toThrow(/contains a "\."/);
    expect(() =>
      definePlugin({
        id: "meetings.evil",
        version: "1.0.0",
        contributes: {},
      }),
    ).toThrow(/may not contain "\."/);
    // Common safe shapes still work.
    expect(() =>
      definePlugin({ id: "kebab-case", version: "1.0.0", contributes: {} }),
    ).not.toThrow();
    expect(() =>
      definePlugin({ id: "snake_case", version: "1.0.0", contributes: {} }),
    ).not.toThrow();
    expect(() =>
      definePlugin({ id: "alphanumeric123", version: "1.0.0", contributes: {} }),
    ).not.toThrow();
  });

  it("rejects missing or empty version", () => {
    expect(() =>
      definePlugin({ id: "test", contributes: {} } as PluginManifest),
    ).toThrow(/version/);
    expect(() =>
      definePlugin({ id: "test", version: "", contributes: {} }),
    ).toThrow(/version/);
  });

  it("rejects missing contributes", () => {
    expect(() =>
      definePlugin({ id: "test", version: "1.0.0" } as PluginManifest),
    ).toThrow(/contributes/);
  });

  it("deep-freezes serverActions values — action.policy + nested requires + targetShape are immutable post-validation (external review #3 P1)", async () => {
    // External review #3 P1: previously only the serverActions
    // RECORD was frozen, leaving each ServerAction spec mutable.
    // A caller could mutate action.policy / action.targetShape /
    // action.policy.requires AFTER the boot graph validator
    // inspected them — silently re-authorizing the action under a
    // different policy at runtime.
    const { defineServerAction } = await import("./serverAction.js");
    const act = defineServerAction({
      name: "act",
      policy: "freeze-action.act",
      targetShape: { meetingId: "string" },
      validateInput: () => undefined,
      handler: async () => "ok",
    });
    const p = definePlugin({
      id: "freeze-action",
      version: "1.0.0",
      contributes: {
        serverActions: { act },
        accessControl: {
          policies: [
            {
              id: "freeze-action.act",
              requires: { edge: { predicate: "ORGANIZES", subject: "$persona", object: "$target.meetingId" } },
            },
          ],
        },
      },
    });
    const action = p.contributes.serverActions?.act;
    expect(action).toBeDefined();
    // The action spec itself is frozen — top-level mutation throws.
    expect(Object.isFrozen(action)).toBe(true);
    expect(() => {
      (action as unknown as { name: string }).name = "renamed";
    }).toThrow();
    expect(() => {
      (action as unknown as { policy: unknown }).policy = "other.policy";
    }).toThrow();
    // targetShape is frozen — a caller cannot widen the target bag
    // after the validator inspected it.
    expect(Object.isFrozen(action!.targetShape)).toBe(true);
    expect(() => {
      (action!.targetShape as unknown as Record<string, string>).extraField =
        "string";
    }).toThrow();

    // The nested policy expression (PolicyDef.requires.edge) is
    // deep-frozen — a caller cannot swap the predicate or the
    // subject/object reference after the validator inspected them.
    const policyDef = p.contributes.accessControl?.policies?.[0];
    expect(policyDef).toBeDefined();
    const requires = (policyDef as unknown as { requires: unknown }).requires;
    expect(Object.isFrozen(requires)).toBe(true);
    expect(() => {
      (requires as unknown as { role: string }).role = "case_manager";
    }).toThrow();
    // Even one level deeper — the .edge object inside requires.
    const edge = (requires as unknown as { edge: unknown }).edge;
    expect(Object.isFrozen(edge)).toBe(true);
    expect(() => {
      (edge as unknown as { predicate: string }).predicate = "OTHER";
    }).toThrow();
  });

  it("defineServerAction freezes spec.deps so a caller cannot inject extra deps post-registration (iter 46 adversarial follow-up)", async () => {
    // External review #3 P1 covered policy + targetShape + the spec
    // container. The adversarial review in iter 46 surfaced that
    // spec.deps was NOT covered. Attack: a caller holds an action
    // reference; after registration completes (consumes-check
    // already ran), the caller does `action.deps.newKey = someRef`.
    // ServerActionRegistry's per-call resolveDeps walks
    // Object.entries(action.deps), so the injected ref is resolved
    // and handed to the handler in ctx.deps.newKey — bypassing the
    // plugin's consumes:[] declaration entirely.
    //
    // The fix: deep-freeze spec.deps in defineServerAction. Test
    // pins both that the deps record is frozen AND that injection
    // throws.
    const { defineServerAction, createApiRef } = await import("./index.js");
    interface OtherApi {
      x(): void;
    }
    const otherRef = createApiRef<OtherApi>({ id: "iter46.other" });
    const someRef = createApiRef<OtherApi>({ id: "iter46.some" });
    const act = defineServerAction({
      name: "act",
      policy: "iter46.act",
      targetShape: {},
      deps: { other: otherRef },
      validateInput: () => undefined,
      handler: async () => "ok",
    });

    // deps record is frozen.
    expect(Object.isFrozen(act.deps)).toBe(true);
    // Attempting to inject a new key throws (strict mode under
    // Vitest is on).
    expect(() => {
      (act.deps as unknown as Record<string, unknown>).newKey = someRef;
    }).toThrow();
    // Existing key cannot be reassigned either.
    expect(() => {
      (act.deps as unknown as Record<string, unknown>).other = someRef;
    }).toThrow();
  });

  it("deepFreeze leaves Drizzle tables alone (heuristic: non-plain-Object prototypes bail) (external review #3 P1)", async () => {
    // The deep-freeze logic intentionally bails on class instances
    // (Drizzle tables, xstate machines, Date, etc.) because freezing
    // their internals would break runtime behavior. Pin that
    // contract by passing a real Drizzle table through definePlugin
    // and asserting the table is NOT frozen at its symbol-bearing
    // internals — only the record container is.
    const { sqliteTable, text } = await import("drizzle-orm/sqlite-core");
    const t = sqliteTable("freeze_table", { id: text("id").primaryKey() });
    const p = definePlugin({
      id: "freeze-table-test",
      version: "1.0.0",
      contributes: { tables: { t } },
    });
    expect(Object.isFrozen(p.contributes.tables)).toBe(true);
    // The Drizzle table itself is NOT frozen — Drizzle attaches
    // Symbols and caches that would break under deep-freeze.
    expect(Object.isFrozen(t)).toBe(false);
  });
});
