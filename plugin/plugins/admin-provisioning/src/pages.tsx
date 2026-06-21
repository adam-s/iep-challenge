/**
 * @plugin/plugin-admin-provisioning — page contributions.
 *
 * Iter 71 shipped /admin/staff (renamed /admin/people in iter 79x
 * because the directory holds family members too). Iter 72 added
 * /admin/students.
 *
 * The /admin/assignments route was deleted in the Person-360
 * re-architecture (A2/A3) — its case-detail surface is now the
 * canonical /students/:studentId page in the meetings plugin, which
 * serves all personas (staff manage; family/student read).
 */
import { PageBlueprint } from "@plugin/ui";
import { PeoplePage } from "./pages/PeoplePage.js";
import { StudentsPage } from "./pages/StudentsPage.js";

export const peoplePageBlueprint = PageBlueprint.create({
  name: "admin-people",
  path: "/admin/people",
  title: "People",
  render: PeoplePage,
});

export const studentsPageBlueprint = PageBlueprint.create({
  name: "admin-students",
  path: "/admin/students",
  title: "Students",
  render: StudentsPage,
});

export const adminProvisioningPageExtensions = [
  peoplePageBlueprint,
  studentsPageBlueprint,
];
