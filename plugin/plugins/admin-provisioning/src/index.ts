/**
 * @plugin/plugin-admin-provisioning — runtime admin provisioning.
 *
 * Iter 71. Thin plugin that contributes pages + nav for the
 * district administrator to add people, students, and relationships
 * at runtime. All writes go through the OWNING plugin's actions
 * (directory.addPerson for people; meetings.* for students +
 * relationships in iters 72-73). This plugin owns NO tables, NO
 * apiRefs, NO actions — just pages.
 *
 * Stands in for the SIS integration a real district would have.
 *
 * Iter 79x renames the people page from /admin/staff to
 * /admin/people. The directory holds family members alongside
 * staff; "Staff" was misnamed.
 */
import { definePlugin } from "@plugin/core";
import { NavItemBlueprint } from "@plugin/ui";
import { Users, GraduationCap } from "lucide-react";
import {
  adminProvisioningPageExtensions,
  peoplePageBlueprint,
  studentsPageBlueprint,
} from "./pages.js";

export default definePlugin({
  id: "admin-provisioning",
  version: "0.0.0",
  contributes: {
    extensions: [
      NavItemBlueprint.create({
        name: "admin-people",
        href: "/admin/people",
        label: "People",
        section: "Admin",
        order: 5,
        icon: Users,
      }),
      NavItemBlueprint.create({
        name: "admin-students",
        href: "/admin/students",
        // Iter 75: drop the "(admin)" disambiguator parens — the
        // ADMIN section header already disambiguates from the App-
        // section "Students" link.
        label: "Students",
        section: "Admin",
        order: 6,
        icon: GraduationCap,
      }),
      ...adminProvisioningPageExtensions,
    ],
  },
  activate(ctx) {
    ctx.logger.info(
      "admin-provisioning: activated (2 pages: people + students)",
    );
    void peoplePageBlueprint;
    void studentsPageBlueprint;
  },
});
