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

      (p as unknown as { id: string }).id = "other";
    }).toThrow();
  });

  it("deep-freezes contributes arrays — post-validation push() throws (anti-tamper)", () => {

    

    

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
    expect(called).toBe(false); 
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

    // Same reasoning for "/": it separates pluginId from name in extension
    // ids, so an unforbidden "/" lets plugin "a/b"+ext "c" and plugin
    // "a"+ext "b/c" both mint "a/b/c" — a silent cross-plugin collision.
    expect(() =>
      definePlugin({ id: "a/b", version: "1.0.0", contributes: {} }),
    ).toThrow(/contains a "\/"/);
    expect(() =>
      definePlugin({ id: "a/b", version: "1.0.0", contributes: {} }),
    ).toThrow(/may not contain "\//);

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
    
    expect(Object.isFrozen(action)).toBe(true);
    expect(() => {
      (action as unknown as { name: string }).name = "renamed";
    }).toThrow();
    expect(() => {
      (action as unknown as { policy: unknown }).policy = "other.policy";
    }).toThrow();

    expect(Object.isFrozen(action!.targetShape)).toBe(true);
    expect(() => {
      (action!.targetShape as unknown as Record<string, string>).extraField =
        "string";
    }).toThrow();

    
    
    const policyDef = p.contributes.accessControl?.policies?.[0];
    expect(policyDef).toBeDefined();
    const requires = (policyDef as unknown as { requires: unknown }).requires;
    expect(Object.isFrozen(requires)).toBe(true);
    expect(() => {
      (requires as unknown as { role: string }).role = "case_manager";
    }).toThrow();
    
    const edge = (requires as unknown as { edge: unknown }).edge;
    expect(Object.isFrozen(edge)).toBe(true);
    expect(() => {
      (edge as unknown as { predicate: string }).predicate = "OTHER";
    }).toThrow();
  });

  it("defineServerAction freezes spec.deps so a caller cannot inject extra deps post-registration (iter 46 adversarial follow-up)", async () => {

    

    

    

    
    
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

    expect(Object.isFrozen(act.deps)).toBe(true);

    expect(() => {
      (act.deps as unknown as Record<string, unknown>).newKey = someRef;
    }).toThrow();
    
    expect(() => {
      (act.deps as unknown as Record<string, unknown>).other = someRef;
    }).toThrow();
  });

  it("deepFreeze leaves Drizzle tables alone (heuristic: non-plain-Object prototypes bail) (external review #3 P1)", async () => {

    

    
    const { sqliteTable, text } = await import("drizzle-orm/sqlite-core");
    const t = sqliteTable("freeze_table", { id: text("id").primaryKey() });
    const p = definePlugin({
      id: "freeze-table-test",
      version: "1.0.0",
      contributes: { tables: { t } },
    });
    expect(Object.isFrozen(p.contributes.tables)).toBe(true);

    expect(Object.isFrozen(t)).toBe(false);
  });
});
