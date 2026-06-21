/**
 * @plugin/plugin-meetings-config — schemas + admin nav for the
 * eight meetings config sections. Lifts apps/meetings/config/
 * shape (federal floor + state overlay + district overlay) into
 * the framework's Resolver-driven layering per D-0022.
 *
 * No runtime tables, no server actions — config-only. The runtime
 * plugin (plugin-meetings, Tranche 5) consumes the merged config
 * through ctx.config.get().
 */
import { definePlugin } from "@plugin/core";
import { NavItemBlueprint } from "@plugin/ui";
import {
  Building2,
  UserCheck,
  Stethoscope,
  GitBranch,
  ClipboardList,
  Clock,
  Type,
  Quote,
} from "lucide-react";
import {
  Citations,
  District,
  Factors,
  MeetingGates,
  PwnFields,
  Roles,
  Terminology,
  Timelines,
} from "./schemas.js";
import { meetingsConfigApiRef } from "./apiRefs.js";

export * from "./schemas.js";
export { meetingsConfigApiRef } from "./apiRefs.js";
export type { MeetingsConfigApi } from "./apiRefs.js";

export default definePlugin({
  id: "meetings-config",
  version: "0.0.0",
  contributes: {
    apiRefs: [meetingsConfigApiRef],
    sections: {
      district: District,
      roles: Roles,
      factors: Factors,
      "meeting-gates": MeetingGates,
      "pwn-fields": PwnFields,
      timelines: Timelines,
      terminology: Terminology,
      citations: Citations,
    },
    extensions: [
      NavItemBlueprint.create({
        name: "district",
        href: "/admin/district",
        label: "District",
        section: "Meetings",
        order: 10,
        icon: Building2,
      }),
      NavItemBlueprint.create({
        name: "roles",
        href: "/admin/roles",
        label: "Roles",
        section: "Meetings",
        order: 20,
        icon: UserCheck,
      }),
      NavItemBlueprint.create({
        name: "factors",
        href: "/admin/factors",
        label: "Factors",
        section: "Meetings",
        order: 30,
        icon: Stethoscope,
      }),
      NavItemBlueprint.create({
        name: "meeting-gates",
        href: "/admin/meeting-gates",
        label: "Meeting gates",
        section: "Meetings",
        order: 40,
        icon: GitBranch,
      }),
      NavItemBlueprint.create({
        name: "pwn-fields",
        href: "/admin/pwn-fields",
        label: "PWN fields",
        section: "Meetings",
        order: 50,
        icon: ClipboardList,
      }),
      NavItemBlueprint.create({
        name: "timelines",
        href: "/admin/timelines",
        label: "Timelines",
        section: "Meetings",
        order: 60,
        icon: Clock,
      }),
      NavItemBlueprint.create({
        name: "terminology",
        href: "/admin/terminology",
        label: "Terminology",
        section: "Meetings",
        order: 70,
        icon: Type,
      }),
      NavItemBlueprint.create({
        name: "citations",
        href: "/admin/citations",
        label: "Citations",
        section: "Meetings",
        order: 80,
        icon: Quote,
      }),
    ],
  },
  activate(ctx) {
    // Iter 73 (D-0050): build the role-eligibility lookup once at
    // activation from the merged roles config. The runtime meetings
    // plugin (and admin-provisioning's assignments page) read this
    // through meetingsConfigApiRef instead of touching the section
    // directly — that's the sanctioned cross-plugin path.
    type RoleRow = {
      readonly id: string;
      readonly label?: string;
      readonly required?: boolean;
      readonly eligibleKinds?: readonly string[];
    };
    const rolesConfig = ctx.config.get<readonly RoleRow[]>("roles");
    const eligibleKindsByRole = new Map<string, readonly string[]>();
    const roleList: { id: string; label: string; required: boolean }[] = [];
    if (Array.isArray(rolesConfig)) {
      for (const r of rolesConfig) {
        if (typeof r.id !== "string") continue;
        if (Array.isArray(r.eligibleKinds)) {
          eligibleKindsByRole.set(r.id, [...r.eligibleKinds]);
        }
        roleList.push({
          id: r.id,
          label: r.label ?? r.id,
          required: r.required ?? false,
        });
      }
    }
    ctx.api.register(meetingsConfigApiRef, {
      eligibleKindsForRole(roleId) {
        return eligibleKindsByRole.get(roleId) ?? [];
      },
      listRoles() {
        return roleList;
      },
    });
    ctx.logger.info(
      `meetings-config: 8 sections registered; ${String(roleList.length)} roles indexed for eligibility lookup`,
    );
  },
});
