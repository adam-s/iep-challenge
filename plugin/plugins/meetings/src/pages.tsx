/**
 * @plugin/plugin-meetings — page contributions.
 *
 * Each PageBlueprint registers a URL pattern + a render function
 * the host's catch-all dispatches to. Plugin pages receive a
 * `PageRenderContext` (params, pathname, searchParams, getApi);
 * they never import the host or Next.
 *
 * Per D-0039 §6, these blueprints attach to the host's
 * `routes:core/app` extension point.
 */
import { PageBlueprint } from "@plugin/ui";
import { MeetingsListPage } from "./pages/MeetingsListPage.js";
import { MeetingDetailPage } from "./pages/MeetingDetailPage.js";
import { CompliancePage } from "./pages/CompliancePage.js";
import { MeetingStatePage } from "./pages/MeetingStatePage.js";
import { AuditPage } from "./pages/AuditPage.js";
import { StudentsPage } from "./pages/StudentsPage.js";
import { StudentDetailPage } from "./pages/StudentDetailPage.js";
import { ConversationPage } from "./pages/ConversationPage.js";
import { ComplianceDashboardPage } from "./pages/ComplianceDashboardPage.js";
import { TodayPage } from "./pages/TodayPage.js";

export const meetingsListPageBlueprint = PageBlueprint.create({
  name: "meetings-list",
  path: "/meetings",
  title: "Meetings",
  render: MeetingsListPage,
});

export const meetingDetailPageBlueprint = PageBlueprint.create({
  name: "meeting-detail",
  path: "/meetings/:meetingId",
  title: "Meeting",
  render: MeetingDetailPage,
});

export const meetingCompliancePageBlueprint = PageBlueprint.create({
  name: "meeting-compliance",
  path: "/meetings/:meetingId/compliance",
  title: "Meeting compliance",
  render: CompliancePage,
});

/**
 * /meetings/:id/state — vertical compliance state timeline.
 * Off the main tab strip; reached via "View state timeline →" link
 * from /compliance. The view all of every state transition that has
 * happened or is expected, rendered as a depth-first tree.
 */
export const meetingStatePageBlueprint = PageBlueprint.create({
  name: "meeting-state",
  path: "/meetings/:meetingId/state",
  title: "Meeting state timeline",
  render: MeetingStatePage,
});

export const meetingAuditPageBlueprint = PageBlueprint.create({
  name: "meeting-audit",
  path: "/meetings/:meetingId/audit",
  title: "Audit trail",
  render: AuditPage,
});

export const studentsPageBlueprint = PageBlueprint.create({
  name: "students",
  path: "/students",
  title: "Students",
  render: StudentsPage,
});

// Iter 51: per-student detail page.
export const studentDetailPageBlueprint = PageBlueprint.create({
  name: "student-detail",
  path: "/students/:studentId",
  title: "Student",
  render: StudentDetailPage,
});

export const meetingConversationPageBlueprint = PageBlueprint.create({
  name: "meeting-conversation",
  path: "/meetings/:meetingId/conversation",
  title: "Meeting conversation",
  render: ConversationPage,
});

export const complianceDashboardBlueprint = PageBlueprint.create({
  name: "compliance",
  path: "/compliance",
  title: "Compliance",
  render: ComplianceDashboardPage,
});

// Iter 49: student-centric per-persona landing.
export const todayPageBlueprint = PageBlueprint.create({
  name: "today",
  path: "/today",
  title: "Today",
  render: TodayPage,
});

export const meetingsPageExtensions = [
  todayPageBlueprint,
  meetingsListPageBlueprint,
  meetingDetailPageBlueprint,
  meetingConversationPageBlueprint,
  meetingCompliancePageBlueprint,
  meetingStatePageBlueprint,
  meetingAuditPageBlueprint,
  studentsPageBlueprint,
  studentDetailPageBlueprint,
  complianceDashboardBlueprint,
];
