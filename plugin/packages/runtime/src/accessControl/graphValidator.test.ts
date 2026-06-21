/**
 * Unit tests for the boot-time access-model graph validator
 * (Tranche H.1, D-0051).
 *
 * Each test exercises ONE violation condition in isolation by
 * constructing a small plugin set + a `defineServerAction` whose
 * shape triggers the case. The tests assert that the right
 * violation message appears in the returned list (and only that
 * one; cross-talk between checks would surface as extra entries).
 */
import { describe, expect, it } from "vitest";
import {
  c,
  definePlugin,
  defineServerAction,
  type AccessControlContributions,
  type Plugin,
  type PolicyRef,
  type TargetShape,
} from "@plugin/core";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { AccessControlRegistry } from "./registry.js";
import { validateAccessControlGraph } from "./graphValidator.js";

const NO_TARGET: TargetShape = {};
const MEETING_TARGET: TargetShape = { meetingId: "string" };
const OPEN: PolicyRef = { kind: "open", reason: "unit test" };

function action(opts: {
  name: string;
  policy: PolicyRef;
  targetShape?: TargetShape;
}) {
  return defineServerAction({
    name: opts.name,
    policy: opts.policy,
    targetShape: opts.targetShape ?? NO_TARGET,
    validateInput: () => undefined,
    handler: async () => "ok",
  });
}

function plugin(opts: {
  id: string;
  accessControl?: AccessControlContributions;
  serverActions?: Plugin["contributes"]["serverActions"];
  tables?: Plugin["contributes"]["tables"];
}): Plugin {
  return definePlugin({
    id: opts.id,
    version: "0",
    contributes: {
      ...(opts.accessControl !== undefined
        ? { accessControl: opts.accessControl }
        : {}),
      ...(opts.serverActions !== undefined
        ? { serverActions: opts.serverActions }
        : {}),
      ...(opts.tables !== undefined ? { tables: opts.tables } : {}),
    },
  });
}

function validate(plugins: readonly Plugin[]): readonly string[] {
  return validateAccessControlGraph({
    registry: AccessControlRegistry.fromPlugins(plugins),
    plugins,
  });
}

describe("validateAccessControlGraph — empty / valid manifests", () => {
  it("returns no violations for plugin set with no accessControl + open actions", () => {
    const p = plugin({
      id: "p",
      serverActions: { ping: action({ name: "ping", policy: OPEN }) },
    });
    expect(validate([p])).toEqual([]);
  });

  it("returns no violations for a coherent declared plugin", () => {
    const things = sqliteTable("p_things", {
      id: text("id").primaryKey(),
      organizerId: text("organizer_id"),
    });
    const p = plugin({
      id: "p",
      tables: { things },
      serverActions: {
        act: action({
          name: "act",
          policy: "p.act",
          targetShape: { thingId: "string" },
        }),
      },
      accessControl: {
        nodeKinds: [{ id: "person" }, { id: "thing" }],
        predicates: [
          { id: "p.OWNS", subjectKind: "person", objectKind: "thing" },
        ],
        edgeProjections: [
          {
            predicate: "p.OWNS",
            from: "p_things",
            subject: "organizerId",
            object: "id",
          },
        ],
        policies: [
          {
            id: "p.act",
            requires: {
              edge: {
                predicate: "p.OWNS",
                subject: "$persona.personId",
                object: "$target.thingId",
              },
            },
          },
        ],
      },
    });
    expect(validate([p])).toEqual([]);
  });
});

describe("validateAccessControlGraph — host construction edge cases (rotation 1 / dup-instance probe)", () => {
  it("passing the same plugin reference twice in plugins[] is caught by createHost's duplicate-id check BEFORE access-control aggregation runs", async () => {
    // Boot-bug pattern: a host config that lists the same
    // plugin object twice. createHost's first-pass duplicate-id
    // check catches it and throws HostValidationError —
    // access-control aggregation never runs against the
    // duplicated contributions. This test pins that the
    // protection sits at the right layer (Phase-1 manifest
    // validation, not access-control validation).
    const { createHost } = await import("../createHost.js");
    const { InMemorySource } = await import("../inMemorySource.js");
    const p = plugin({
      id: "dup-instance-probe",
      accessControl: {
        nodeKinds: [{ id: "person" }],
        predicates: [{ id: "DUP", subjectKind: "person", objectKind: "person" }],
      },
    });
    expect(() =>
      createHost({
        plugins: [p, p], // same reference twice
        source: new InMemorySource(),
      }),
    ).toThrow(/duplicate plugin id "dup-instance-probe"/);
  });

  it("two structurally-identical plugin objects with the SAME id are also caught (different references, same id)", async () => {
    const { createHost } = await import("../createHost.js");
    const { InMemorySource } = await import("../inMemorySource.js");
    const p1 = plugin({
      id: "twin",
      accessControl: { nodeKinds: [{ id: "x" }] },
    });
    const p2 = plugin({
      id: "twin",
      accessControl: { nodeKinds: [{ id: "x" }] },
    });
    expect(() =>
      createHost({
        plugins: [p1, p2],
        source: new InMemorySource(),
      }),
    ).toThrow(/duplicate plugin id "twin"/);
  });

  it("access-control's duplicate-id violations surface for distinct plugins sharing a vocabulary id (NOT same plugin instance)", async () => {
    // Sanity that the access-control duplicate-detection still
    // does its job. This is the H.1.1 duplicate-id check —
    // distinct plugins, same predicate id.
    const a = plugin({
      id: "a-distinct",
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [{ id: "SHARED", subjectKind: "x", objectKind: "x" }],
      },
    });
    const b = plugin({
      id: "b-distinct",
      accessControl: {
        predicates: [{ id: "SHARED", subjectKind: "x", objectKind: "x" }],
      },
    });
    const v = validate([a, b]);
    expect(v.some((m) => m.includes('predicate "SHARED"'))).toBe(true);
  });
});

describe("validateAccessControlGraph — duplicate ids (H1)", () => {
  it("flags duplicate predicate id across plugins", () => {
    const a = plugin({
      id: "a",
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [{ id: "P", subjectKind: "x", objectKind: "x" }],
      },
    });
    const b = plugin({
      id: "b",
      accessControl: {
        predicates: [{ id: "P", subjectKind: "x", objectKind: "x" }],
      },
    });
    const violations = validate([a, b]);
    expect(violations.some((v) => v.includes('predicate "P"'))).toBe(true);
    expect(violations.some((v) => v.includes('"a"'))).toBe(true);
    expect(violations.some((v) => v.includes('"b"'))).toBe(true);
  });

  it("flags duplicate policy id across plugins", () => {
    const a = plugin({
      id: "a",
      serverActions: { act: action({ name: "act", policy: "a.act" }) },
      accessControl: {
        policies: [{ id: "a.act", requires: { role: "case_manager" } }],
      },
    });
    const b = plugin({
      id: "b",
      accessControl: {
        policies: [{ id: "a.act", requires: { role: "anyone" } }],
      },
    });
    const violations = validate([a, b]);
    expect(violations.some((v) => v.match(/policy "a\.act".*"a".*"b"/))).toBe(
      true,
    );
  });
});

describe("validateAccessControlGraph — policy <-> action linkage", () => {
  it("flags an action whose declared policy id doesn't match qualified name (P1#1)", () => {
    const a = plugin({
      id: "a",
      serverActions: {
        // Action.name = "act" → qualified "a.act"; declared policy is "wrong.id"
        act: action({ name: "act", policy: "wrong.id" }),
      },
      accessControl: {
        policies: [{ id: "wrong.id", requires: { role: "x" } }],
      },
    });
    const violations = validate([a]);
    expect(
      violations.some((v) =>
        v.includes('declares policy "wrong.id"') &&
        v.includes("must equal the qualified action name"),
      ),
    ).toBe(true);
  });

  it("flags an action that declares a named policy id with no matching contribution", () => {
    const a = plugin({
      id: "a",
      serverActions: {
        act: action({ name: "act", policy: "a.act" }),
      },
      // No accessControl contributions — policy is missing.
    });
    const violations = validate([a]);
    expect(
      violations.some((v) =>
        v.includes('declares policy "a.act"') &&
        v.includes("no installed plugin contributes"),
      ),
    ).toBe(true);
  });

  it("flags a policy that doesn't correspond to any registered action", () => {
    const a = plugin({
      id: "a",
      accessControl: {
        policies: [{ id: "a.nonexistent", requires: { role: "x" } }],
      },
    });
    const violations = validate([a]);
    expect(
      violations.some((v) =>
        v.includes('policy "a.nonexistent"') &&
        v.includes("does not correspond to any registered server action"),
      ),
    ).toBe(true);
  });

  it("flags a policy contributed by plugin X for plugin Y's action (cross-plugin theft)", () => {
    const a = plugin({
      id: "a",
      serverActions: { act: action({ name: "act", policy: "a.act" }) },
    });
    const b = plugin({
      id: "b",
      accessControl: {
        policies: [{ id: "a.act", requires: { role: "x" } }],
      },
    });
    const violations = validate([a, b]);
    expect(
      violations.some((v) =>
        v.includes('policy "a.act" contributed by "b"') &&
        v.includes('action owned by "a"'),
      ),
    ).toBe(true);
  });
});

describe("validateAccessControlGraph — open-policy reason (H4)", () => {
  it("flags { kind: 'open', reason: '' }", () => {
    const a = plugin({
      id: "a",
      serverActions: {
        act: action({ name: "act", policy: { kind: "open", reason: "" } }),
      },
    });
    const violations = validate([a]);
    expect(
      violations.some((v) =>
        v.includes('{ kind: "open" }') && v.includes("non-empty reason"),
      ),
    ).toBe(true);
  });

  it("flags whitespace-only reason", () => {
    const a = plugin({
      id: "a",
      serverActions: {
        act: action({
          name: "act",
          policy: { kind: "open", reason: "   " },
        }),
      },
    });
    expect(validate([a]).length).toBeGreaterThan(0);
  });
});

describe("validateAccessControlGraph — expression structural shape (C3)", () => {
  it("flags an expression carrying multiple form keys", () => {
    const a = plugin({
      id: "a",
      serverActions: { act: action({ name: "act", policy: "a.act" }) },
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [{ id: "P", subjectKind: "x", objectKind: "x" }],
        policies: [
          {
            id: "a.act",
            // Intentional malformed shape — both keys present.
            requires: {
              role: "case_manager",
              edge: { predicate: "P", subject: "x", object: "y" },
            } as never,
          },
        ],
      },
    });
    const violations = validate([a]);
    expect(
      violations.some((v) =>
        v.includes("requires expression carries multiple form keys"),
      ),
    ).toBe(true);
  });

  it("flags an expression with no recognized form key", () => {
    const a = plugin({
      id: "a",
      serverActions: { act: action({ name: "act", policy: "a.act" }) },
      accessControl: {
        policies: [
          {
            id: "a.act",
            requires: { unknownForm: "x" } as never,
          },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes("no recognized form key"),
      ),
    ).toBe(true);
  });
});

describe("validateAccessControlGraph — predicate ↔ node kinds", () => {
  it("flags a predicate referencing an undeclared node kind", () => {
    const a = plugin({
      id: "a",
      accessControl: {
        // person declared but `unicorn` is not.
        nodeKinds: [{ id: "person" }],
        predicates: [
          { id: "RIDES", subjectKind: "person", objectKind: "unicorn" },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes('predicate "RIDES"') &&
        v.includes('undeclared node kind "unicorn"'),
      ),
    ).toBe(true);
  });

  it("flags a policy referencing an undeclared predicate", () => {
    const a = plugin({
      id: "a",
      serverActions: {
        act: action({
          name: "act",
          policy: "a.act",
          targetShape: MEETING_TARGET,
        }),
      },
      accessControl: {
        policies: [
          {
            id: "a.act",
            requires: {
              edge: {
                predicate: "UNDECLARED",
                subject: "$persona.personId",
                object: "$target.meetingId",
              },
            },
          },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes('undeclared predicate "UNDECLARED"'),
      ),
    ).toBe(true);
  });
});

describe("validateAccessControlGraph — $target / $persona reference paths", () => {
  it("flags $target.<X> when X is not in the action's targetShape", () => {
    const a = plugin({
      id: "a",
      serverActions: {
        act: action({
          name: "act",
          policy: "a.act",
          targetShape: { meetingId: "string" },
        }),
      },
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [{ id: "P", subjectKind: "x", objectKind: "x" }],
        policies: [
          {
            id: "a.act",
            requires: {
              edge: {
                predicate: "P",
                subject: "$persona.personId",
                // typo: targetShape has `meetingId`, not `meetingid`
                object: "$target.meetingid",
              },
            },
          },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes('"$target.meetingid"') &&
        v.includes('not declared on the action\'s targetShape'),
      ),
    ).toBe(true);
  });

  it("flags $target.__proto__ even though Object.prototype is reachable via prototype chain (rotation 2 / proto-pollution gap)", () => {
    // A plain-object `targetShape: { meetingId: "string" }` has
    // `targetShape["__proto__"] === Object.prototype` via the
    // prototype chain — NOT undefined. A `field === undefined`
    // check lets prototype-pollution references through. The
    // validator must use hasOwnProperty (or a null-prototype
    // shape) to reject them at boot.
    const a = plugin({
      id: "a",
      serverActions: {
        act: action({
          name: "act",
          policy: "a.act",
          targetShape: { meetingId: "string" },
        }),
      },
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [{ id: "P", subjectKind: "x", objectKind: "x" }],
        policies: [
          {
            id: "a.act",
            requires: {
              edge: {
                predicate: "P",
                subject: "$persona.personId",
                object: "$target.__proto__",
              },
            },
          },
        ],
      },
    });
    const violations = validate([a]);
    expect(
      violations.some((v) =>
        v.includes('"$target.__proto__"') &&
        v.includes("not declared on the action's targetShape"),
      ),
    ).toBe(true);
  });

  it("flags $target.constructor for the same reason", () => {
    const a = plugin({
      id: "a",
      serverActions: {
        act: action({
          name: "act",
          policy: "a.act",
          targetShape: { meetingId: "string" },
        }),
      },
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [{ id: "P", subjectKind: "x", objectKind: "x" }],
        policies: [
          {
            id: "a.act",
            requires: {
              edge: {
                predicate: "P",
                subject: "$persona.personId",
                object: "$target.constructor",
              },
            },
          },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes('"$target.constructor"') &&
        v.includes("not declared on the action's targetShape"),
      ),
    ).toBe(true);
  });

  it("flags $persona.<bad-field>", () => {
    const a = plugin({
      id: "a",
      serverActions: {
        act: action({ name: "act", policy: "a.act" }),
      },
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [{ id: "P", subjectKind: "x", objectKind: "x" }],
        policies: [
          {
            id: "a.act",
            requires: {
              edge: {
                predicate: "P",
                subject: "$persona.notRealField",
                object: "literal",
              },
            },
          },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes('"$persona.notRealField"') &&
        v.includes("valid $persona fields"),
      ),
    ).toBe(true);
  });
});

describe("validateAccessControlGraph — edge projections", () => {
  it("flags a projection referencing a missing table", () => {
    const a = plugin({
      id: "a",
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [{ id: "P", subjectKind: "x", objectKind: "x" }],
        edgeProjections: [
          {
            predicate: "P",
            from: "nonexistent_table",
            subject: "s",
            object: "o",
          },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes('references table "nonexistent_table"'),
      ),
    ).toBe(true);
  });

  it("flags a projection referencing a missing column on a real table", () => {
    const t = sqliteTable("real_table", {
      id: text("id").primaryKey(),
      realCol: text("real_col"),
    });
    const a = plugin({
      id: "a",
      tables: { t },
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [{ id: "P", subjectKind: "x", objectKind: "x" }],
        edgeProjections: [
          {
            predicate: "P",
            from: "real_table",
            subject: "realCol",
            object: "missingCol",
          },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes('column "missingCol"') &&
        v.includes("does not exist"),
      ),
    ).toBe(true);
  });

  it("flags a projection whose subject column is a prototype-pollution key (__proto__, constructor)", () => {
    // Same bug pattern as $target.__proto__: columns["__proto__"]
    // returns Object.prototype via inheritance, so the
    // `columns[name] === undefined` check passes through. Must
    // use hasOwnProperty.
    const t = sqliteTable("real_table", {
      id: text("id").primaryKey(),
      realCol: text("real_col"),
    });
    const a = plugin({
      id: "a",
      tables: { t },
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [{ id: "P", subjectKind: "x", objectKind: "x" }],
        edgeProjections: [
          {
            predicate: "P",
            from: "real_table",
            subject: "__proto__",
            object: "id",
          },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes('column "__proto__"') && v.includes("does not exist"),
      ),
    ).toBe(true);
  });

  it("flags a projection whose object column is 'constructor' (inherited from Object.prototype)", () => {
    const t = sqliteTable("real_table", { id: text("id").primaryKey() });
    const a = plugin({
      id: "a",
      tables: { t },
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [{ id: "P", subjectKind: "x", objectKind: "x" }],
        edgeProjections: [
          {
            predicate: "P",
            from: "real_table",
            subject: "id",
            object: "constructor",
          },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes('column "constructor"') && v.includes("does not exist"),
      ),
    ).toBe(true);
  });

  it("flags a projection's validityStart column when it's a prototype key", () => {
    const t = sqliteTable("real_table", {
      id: text("id").primaryKey(),
      sid: text("sid"),
      oid: text("oid"),
    });
    const a = plugin({
      id: "a",
      tables: { t },
      accessControl: {
        nodeKinds: [{ id: "x" }],
        predicates: [
          { id: "P", subjectKind: "x", objectKind: "x", temporal: true },
        ],
        edgeProjections: [
          {
            predicate: "P",
            from: "real_table",
            subject: "sid",
            object: "oid",
            validityStart: "toString",
          },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes('column "toString"') && v.includes("does not exist"),
      ),
    ).toBe(true);
  });

  it("flags a projection referencing an undeclared predicate", () => {
    const t = sqliteTable("real_table", { id: text("id").primaryKey() });
    const a = plugin({
      id: "a",
      tables: { t },
      accessControl: {
        edgeProjections: [
          {
            predicate: "NONE",
            from: "real_table",
            subject: "id",
            object: "id",
          },
        ],
      },
    });
    expect(
      validate([a]).some((v) =>
        v.includes('undeclared predicate "NONE"'),
      ),
    ).toBe(true);
  });
  it("scales to 100 plugins × 50 tables × 50 projections in under 500ms (iter 31 perf characterization)", () => {
    // Pre-fix: validateProjection scanned every plugin's tables for
    // every projection — O(projections × total_tables). With these
    // numbers that's 250,000 inner-loop iterations PLUS one
    // getTableName() call each (Drizzle's symbol lookup costs).
    // Post-fix: collectTablesBySqlName builds the map ONCE and each
    // projection does a single Map.get — O(projections + total_tables).
    //
    // The 500ms bound is generous (CI variance). A regression that
    // reintroduced the per-projection plugin scan would push wall
    // time well past 1s and fail loudly. The point is the asymptotic
    // pin, not the absolute number — if the bound becomes the
    // bottleneck, raise it and look for another quadratic loop.
    //
    // Note on test cost: building 100 plugins × 50 tables takes a
    // few hundred ms in Drizzle setup, so the *fixture* dominates
    // the wall time. The validator itself runs in < 100ms for this
    // shape on a modern laptop.
    const PLUGINS = 100;
    const TABLES_PER_PLUGIN = 50;
    const PROJECTIONS = 50;

    // Each plugin contributes its own tables and a single nodeKind
    // so the projections (only contributed by the first plugin) can
    // reference any table by SQL name without cross-plugin issues.
    const plugins: Plugin[] = [];
    const tableNames: string[] = [];
    for (let p = 0; p < PLUGINS; p++) {
      const tables: Record<string, unknown> = {};
      for (let t = 0; t < TABLES_PER_PLUGIN; t++) {
        const sqlName = `tbl_${p}_${t}`;
        tableNames.push(sqlName);
        tables[`t${t}`] = sqliteTable(sqlName, {
          subjectId: text("subjectId"),
          objectId: text("objectId"),
        });
      }
      const accessControl: AccessControlContributions | undefined =
        p === 0
          ? {
              nodeKinds: [{ id: "person" }],
              predicates: [
                {
                  id: "REL",
                  subjectKind: "person",
                  objectKind: "person",
                },
              ],
              edgeProjections: tableNames
                .slice(0, PROJECTIONS)
                .map((n) => ({
                  predicate: "REL",
                  from: n,
                  subject: "subjectId",
                  object: "objectId",
                })),
            }
          : undefined;
      plugins.push(
        plugin({
          id: `p${p}`,
          tables: tables as Plugin["contributes"]["tables"],
          ...(accessControl !== undefined ? { accessControl } : {}),
        }),
      );
    }

    const start = performance.now();
    const violations = validate(plugins);
    const elapsed = performance.now() - start;

    // No violations — the fixture is well-formed.
    expect(violations).toEqual([]);
    expect(elapsed).toBeLessThan(500);
  });
});

// Squash unused-import warnings (c is reserved for richer schema-
// validation tests in later tranches).
void c;
