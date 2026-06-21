/**
 * Boot coverage gate — asserts the access-control surface is
 * complete by construction.
 *
 *   1. Every contributed server action (scope: "action") has a
 *      matching policy with the same qualified id (the graph
 *      validator already enforces this at boot; we re-assert
 *      programmatically so a future loosening of the validator
 *      doesn't silently degrade coverage).
 *   2. Every contributed policy of scope "action" matches a
 *      registered action.
 *   3. Policies of scope "read" follow the `${pluginId}.<name>`
 *      convention and live in the contributor's namespace.
 *   4. Every action's owner plugin declares at least one audit
 *      emitter — actions that mutate state without recording the
 *      mutation are a bug class (the action's success/fail
 *      framework-stamped meta is not enough; the plugin must also
 *      declare its own typed events for the projection layer).
 *
 * Failures here name the specific gap (which action, which
 * plugin) so a fix is one-line.
 */
import { describe, expect, it } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { createTestHost } from "@plugin/runtime";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import documentPlugin from "@plugin/plugin-document";
import directoryPlugin from "@plugin/plugin-directory";
import iepPlugin from "@plugin/plugin-iep";
import matterPlugin from "@plugin/plugin-matter";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";

describe("access-control boot coverage", () => {
  async function bootedHost() {
    const sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    const dbClient = drizzle(sqlite);
    const { host } = await createTestHost({
      plugins: [
        breadcrumbPlugin,
        matterPlugin,
        documentPlugin,
        iepPlugin,
        directoryPlugin,
        workflowPlugin,
        pwnPlugin,
        messagesPlugin,
      ],
      dbClient,
    });
    return host;
  }

  it("every contributed server action has a matching action policy", async () => {
    const host = await bootedHost();
    const allActions = host.serverActionRegistry.list();
    const actionPolicies = new Set<string>();
    for (const plugin of host.plugins) {
      for (const policy of plugin.contributes.accessControl?.policies ?? []) {

        
        const scope = policy.scope ?? "action";
        if (scope === "action") actionPolicies.add(policy.id);
      }
    }
    const missing: string[] = [];
    for (const action of allActions) {
      const policy = action.action.policy;
      if (typeof policy !== "string") continue; 
      if (!actionPolicies.has(policy)) missing.push(action.qualifiedName);
    }
    expect(missing, `actions with no matching policy: ${missing.join(", ")}`).toEqual(
      [],
    );
  });

  it("every action-scoped policy matches a registered action", async () => {
    const host = await bootedHost();
    const actionNames = new Set(
      host.serverActionRegistry.list().map((e) => e.qualifiedName),
    );
    const orphans: string[] = [];
    for (const plugin of host.plugins) {
      for (const policy of plugin.contributes.accessControl?.policies ?? []) {
        const scope = policy.scope ?? "action";
        if (scope !== "action") continue;
        if (!actionNames.has(policy.id)) orphans.push(policy.id);
      }
    }
    expect(
      orphans,
      `policies with scope:"action" but no matching action: ${orphans.join(", ")}`,
    ).toEqual([]);
  });

  it("scope:'read' policies live in their contributor's namespace", async () => {
    const host = await bootedHost();
    const violations: string[] = [];
    for (const plugin of host.plugins) {
      for (const policy of plugin.contributes.accessControl?.policies ?? []) {
        if (policy.scope !== "read") continue;
        if (!policy.id.startsWith(`${plugin.id}.`)) {
          violations.push(
            `policy "${policy.id}" contributed by plugin "${plugin.id}" but id does not start with "${plugin.id}."`,
          );
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("every plugin with mutating actions declares at least one audit emitter", async () => {
    const host = await bootedHost();
    const actionsByPlugin = new Map<string, number>();
    for (const entry of host.serverActionRegistry.list()) {

      
      if (typeof entry.action.policy !== "string") continue;
      actionsByPlugin.set(
        entry.pluginId,
        (actionsByPlugin.get(entry.pluginId) ?? 0) + 1,
      );
    }
    const gaps: string[] = [];
    for (const plugin of host.plugins) {
      const actionCount = actionsByPlugin.get(plugin.id) ?? 0;
      if (actionCount === 0) continue;
      const emitters = plugin.contributes.auditEmitters ?? [];
      if (emitters.length === 0) {
        gaps.push(
          `plugin "${plugin.id}" contributes ${String(actionCount)} action(s) but declares no auditEmitters`,
        );
      }
    }
    expect(gaps).toEqual([]);
  });

  it("the access-control registry contains every persona kind referenced by policies", async () => {
    const host = await bootedHost();

    
    
    const declaredKinds = new Set<string>();
    for (const plugin of host.plugins) {
      for (const k of plugin.contributes.accessControl?.personaKinds ?? []) {
        declaredKinds.add(k.id);
      }
    }
    interface ExprLike {
      readonly role?: string;
      readonly any?: ReadonlyArray<ExprLike>;
      readonly all?: ReadonlyArray<ExprLike>;
      readonly not?: ExprLike;
    }
    const referencedKinds = new Set<string>();
    function walk(expr: ExprLike): void {
      if (expr === null || typeof expr !== "object") return;
      if (typeof expr.role === "string") referencedKinds.add(expr.role);
      if (Array.isArray(expr.any)) for (const c of expr.any) walk(c);
      if (Array.isArray(expr.all)) for (const c of expr.all) walk(c);
      if (expr.not !== undefined && typeof expr.not === "object") {
        walk(expr.not);
      }
    }
    for (const plugin of host.plugins) {
      for (const policy of plugin.contributes.accessControl?.policies ?? []) {
        walk(policy.requires as unknown as ExprLike);
      }
    }
    const undeclared: string[] = [];
    for (const kind of referencedKinds) {
      if (!declaredKinds.has(kind)) undeclared.push(kind);
    }
    expect(
      undeclared,
      `roles referenced in policies but never declared in personaKinds: ${undeclared.join(", ")}`,
    ).toEqual([]);
  });

  it("every audit emitter id lives in its plugin's namespace", async () => {
    const host = await bootedHost();
    const violations: string[] = [];
    for (const plugin of host.plugins) {
      for (const emitter of plugin.contributes.auditEmitters ?? []) {
        if (!emitter.startsWith(`${plugin.id}.`)) {
          violations.push(
            `plugin "${plugin.id}" declares emitter "${emitter}" outside its namespace`,
          );
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
