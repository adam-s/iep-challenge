/**
 * The interop tRPC router. ONE mutation: `sync` — admin-only, fetches the
 * roster OUTSIDE the transaction (network IO never holds a write lock), then
 * reconciles + audits atomically:
 *   - per changed matter: a STAFF-visible timeline event (the family's Change
 *     rail never shows roster plumbing; the edges themselves are what change
 *     what a family member can see);
 *   - one summary row (channel "interop", target "oneroster") carrying the
 *     full report — the ops record. No envelope: it's not a matter fact.
 * The portal client is injected (undefined = unconfigured → PRECONDITION).
 */
import {
  protectedProcedure,
  router,
  TRPCError,
  type AccessControlService,
  type AuditorService,
  type DrizzleClient,
  type Principal,
} from "@keystone/backend-plugin-api";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import type { MatterService } from "@keystone/plugin-matter-backend";
import { interopSyncPolicy, SOURCE_ONEROSTER, type SyncReport } from "@keystone/plugin-interop-common";
import { INTEROP_PLUGIN_ID } from "@keystone/plugin-interop-common";
import type { OneRosterClient } from "./oneRosterClient.js";
import { syncRoster } from "./sync.js";

export interface InteropRouterDeps {
  readonly db: DrizzleClient;
  readonly directory: DirectoryService;
  readonly matters: MatterService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  /** undefined = no portal configured (the sync mutation refuses to run). */
  readonly client: OneRosterClient | undefined;
  readonly onChanged?: () => void;
}

export function createInteropRouter(deps: InteropRouterDeps) {
  const enforce = (principal: Principal): void => {
    const decision = deps.accessControl.canPerform(interopSyncPolicy, {}, principal);
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  return router({
    sync: protectedProcedure.mutation(async ({ ctx }): Promise<SyncReport> => {
      enforce(ctx.principal);
      if (deps.client === undefined) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "OneRoster portal is not configured (interop.oneRosterBaseUrl)" });
      }
      // Network IO OUTSIDE the transaction.
      const users = await deps.client.getAllUsers();
      const now = new Date().toISOString();
      const report = deps.db.transaction((): SyncReport => {
        const r = syncRoster({ directory: deps.directory, matters: deps.matters }, users, now);
        for (const matterId of r.mattersChanged) {
          deps.auditor.emit({
            channel: INTEROP_PLUGIN_ID,
            action: "roster_synced",
            principalId: ctx.principal.id,
            targetId: matterId,
            payload: { timeline: { visibility: "staff", title: "Student roster synced", detail: "The team list was updated from the district roster" } },
          });
        }
        // The ops summary — deliberately envelope-less (not a matter fact).
        deps.auditor.emit({
          channel: INTEROP_PLUGIN_ID,
          action: "roster_sync_completed",
          principalId: ctx.principal.id,
          targetId: SOURCE_ONEROSTER,
          payload: { report: r },
        });
        return r;
      });
      try {
        deps.onChanged?.();
      } catch {
        // committed; realtime is fire-and-forget
      }
      return report;
    }),
  });
}

export type InteropRouter = ReturnType<typeof createInteropRouter>;
