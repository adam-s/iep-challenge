/**
 * apiRefs.ts — the public seam for sibling-plugin imports.
 *
 * Iter 73: meetings-config is no longer "config-only" — it now
 * exposes a small read API so the runtime meetings plugin (and the
 * admin-provisioning page) can ask "which directory persona-kinds
 * may fill role X?" without each consumer parsing the merged config
 * itself. The boundary rule allows only the OWNER plugin to read a
 * config section via ctx.config.get(); the api ref is the sanctioned
 * cross-plugin read path. D-0050 (Option A).
 */
import { createApiRef } from "@plugin/core";

export interface MeetingsConfigApi {
  /**
   * Iter 73 (D-0050): role eligibility — the directory persona-kinds
   * eligible to fill the given IEP-team role. Read from the merged
   * config; returns [] for unknown roleIds. Idempotent + pure (the
   * merged config is read once at activate-time and cached for the
   * lifetime of the plugin).
   */
  eligibleKindsForRole(roleId: string): readonly string[];
  /**
   * Iter 73: every role declared by the merged config, in order.
   * Surface for the admin UI's role-picker dropdowns when they need
   * the full list rather than a single lookup.
   */
  listRoles(): readonly {
    readonly id: string;
    readonly label: string;
    readonly required: boolean;
  }[];
}

export const meetingsConfigApiRef = createApiRef<MeetingsConfigApi>({
  id: "plugin.meetings-config",
});
