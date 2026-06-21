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

/**
 * Generate a synthetic plugin set sized by `pluginCount`. Each
 * plugin contributes:
 *   - a unique nodeKind
 *   - one predicate
 *   - one edge projection (over a Drizzle table the plugin owns)
 *   - `actionsPerPlugin` actions, each gated by its own named
 *     policy
 *
 * Resulting graph size is roughly `pluginCount * (4 +
 * actionsPerPlugin * 2)` contribution entries; validator must
 * walk every entry. Designed to exercise every cross-reference
 * pass (predicate ↔ nodeKind, policy ↔ predicate, action ↔ policy,
 * projection ↔ table/column).
 */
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

/** Time a single validate run; returns elapsed ms (best of 3). */
function measure(plugins: readonly Plugin[]): number {
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const t0 = performance.now();
    const reg = AccessControlRegistry.fromPlugins(plugins);
    const v = validateAccessControlGraph({ registry: reg, plugins });
    // The validator returns a violation list; we only care about
    // walk cost, not contents. Force-evaluate length so the engine
    // doesn't elide work.
    void v.length;
    const t1 = performance.now();
    if (t1 - t0 < best) best = t1 - t0;
  }
  return best;
}

describe("graphValidator scaling (rotation 5 / performance)", () => {
  it("validates a small synthetic graph (~250 contributions) under 100ms", () => {
    // Sanity: a small graph completes quickly. Generous upper
    // bound; primarily catches catastrophic regressions.
    const plugins = synthesize(5, 10); // 5 plugins × 10 actions
    const ms = measure(plugins);
    expect(ms).toBeLessThan(100);
  });

  it("scales roughly linearly: 10× the graph takes ≪ 10² × the time (no quadratic regression)", () => {
    // Two sizes, 10× difference. A linear validator should take
    // roughly 10× longer at the larger size. A quadratic
    // validator would take ~100× longer. Allow a generous factor
    // (40×) — anything beyond that signals a real regression.
    //
    // CI is noisy; the `measure()` helper takes the best-of-3 to
    // reduce flake. The ratio is computed on best-of-3 times.
    const small = synthesize(2, 20); // 2 plugins × 20 actions = 40 actions
    const large = synthesize(20, 20); // 20 plugins × 20 actions = 400 actions
    const tSmall = Math.max(measure(small), 0.5); // floor at 0.5ms to avoid divide-by-zero
    const tLarge = measure(large);
    const ratio = tLarge / tSmall;

    // Document the measured ratio in test output for future
    // regression visibility.
    console.log(
      `[graphValidator perf] small=${tSmall.toFixed(2)}ms large=${tLarge.toFixed(
        2,
      )}ms ratio=${ratio.toFixed(1)}x (linear expected ~10x; quadratic would be ~100x)`,
    );

    expect(ratio).toBeLessThan(40);
  });

  it("validates a 1000-action synthetic graph (50 plugins × 20 actions) under 500ms", () => {
    // Documents the upper end of the expected scale. 50 plugins
    // is more than any realistic host today; 20 actions per
    // plugin matches plugin-meetings. A 500ms bound is generous
    // for CI; a real regression would slow this by an order of
    // magnitude.
    const plugins = synthesize(50, 20);
    const ms = measure(plugins);
    console.log(
      `[graphValidator perf] 50 plugins × 20 actions = ${ms.toFixed(2)}ms`,
    );
    expect(ms).toBeLessThan(500);
  });
});

// Squash unused-import warning — c reserved for richer scenarios.
void c;
