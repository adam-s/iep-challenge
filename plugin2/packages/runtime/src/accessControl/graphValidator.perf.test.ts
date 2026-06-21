/**
 * Boot graph-validator performance characterization (rotation 5).
 *
 * Pins the validator's complexity class as linear in the size of
 * the contribution graph. A regression to quadratic would
 * silently slow boot for any host with many plugins; this test
 * asserts the actual scaling ratio between two synthetic loads.
 *
 * The test does NOT assert wall-clock time (flaky in CI). It
 * runs the validator at two sizes and asserts the second run's
 * time is within a generous multiplicative factor of what linear
 * scaling would predict.
 */
import { describe, expect, it } from "vitest";
import {
  c,
  definePlugin,
  defineServerAction,
  type Plugin,
  type PolicyExpression,
} from "@plugin/core";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { AccessControlRegistry } from "./registry.js";
import { validateAccessControlGraph } from "./graphValidator.js";

function synthesize(pluginCount: number, actionsPerPlugin: number): Plugin[] {
  const plugins: Plugin[] = [];
  for (let i = 0; i < pluginCount; i++) {
    const pluginId = `p${i}`;
    const table = sqliteTable(`t_${pluginId}`, {
      id: text("id").primaryKey(),
      organizerId: text("organizer_id"),
    });
    const tables: Record<string, typeof table> = { [pluginId]: table };
    const serverActions: Record<
      string,
      ReturnType<typeof defineServerAction>
    > = {};
    const policies: { id: string; requires: PolicyExpression }[] = [];
    for (let j = 0; j < actionsPerPlugin; j++) {
      const localName = `act${j}`;
      const qualified = `${pluginId}.${localName}`;
      serverActions[localName] = defineServerAction({
        name: localName,
        policy: qualified,
        targetShape: { itemId: "string" },
        validateInput: () => undefined,
        handler: async () => undefined,
      });
      policies.push({
        id: qualified,
        requires: {
          edge: {
            predicate: `${pluginId}.OWNS`,
            subject: "$persona.personId",
            object: "$target.itemId",
          },
        },
      });
    }
    plugins.push(
      definePlugin({
        id: pluginId,
        version: "0",
        contributes: {
          tables,
          serverActions,
          accessControl: {
            nodeKinds: [{ id: `${pluginId}.person` }, { id: `${pluginId}.item` }],
            predicates: [
              {
                id: `${pluginId}.OWNS`,
                subjectKind: `${pluginId}.person`,
                objectKind: `${pluginId}.item`,
              },
            ],
            edgeProjections: [
              {
                predicate: `${pluginId}.OWNS`,
                from: `t_${pluginId}`,
                subject: "organizerId",
                object: "id",
              },
            ],
            policies,
          },
        },
      }),
    );
  }
  return plugins;
}

function measure(plugins: readonly Plugin[]): number {
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const t0 = performance.now();
    const reg = AccessControlRegistry.fromPlugins(plugins);
    const v = validateAccessControlGraph({ registry: reg, plugins });

    
    void v.length;
    const t1 = performance.now();
    if (t1 - t0 < best) best = t1 - t0;
  }
  return best;
}

describe("graphValidator scaling (rotation 5 / performance)", () => {
  it("validates a small synthetic graph (~250 contributions) under 100ms", () => {

    const plugins = synthesize(5, 10); 
    const ms = measure(plugins);
    expect(ms).toBeLessThan(100);
  });

  it("scales roughly linearly: 10× the graph takes ≪ 10² × the time (no quadratic regression)", () => {

    

    
    
    const small = synthesize(2, 20); 
    const large = synthesize(20, 20); 
    const tSmall = Math.max(measure(small), 0.5); 
    const tLarge = measure(large);
    const ratio = tLarge / tSmall;

    
    console.log(
      `[graphValidator perf] small=${tSmall.toFixed(2)}ms large=${tLarge.toFixed(
        2,
      )}ms ratio=${ratio.toFixed(1)}x (linear expected ~10x; quadratic would be ~100x)`,
    );

    expect(ratio).toBeLessThan(40);
  });

  it("validates a 1000-action synthetic graph (50 plugins × 20 actions) under 500ms", () => {

    

    const plugins = synthesize(50, 20);
    const ms = measure(plugins);
    console.log(
      `[graphValidator perf] 50 plugins × 20 actions = ${ms.toFixed(2)}ms`,
    );
    expect(ms).toBeLessThan(500);
  });
});

void c;
