import type { Meta, StoryObj } from "@storybook/react";
import type { FeedPost } from "@plugin/plugin-feed/apiRefs";
import { AuditTrail } from "./AuditTrail.js";

const NOW = Date.now();
function postAt(minutesAgo: number): string {
  return new Date(NOW - minutesAgo * 60_000).toISOString();
}

const POSTS: readonly FeedPost[] = [
  {
    id: "plugin-meetings:meet_demo:proposed",
    sourcePlugin: "plugin-meetings",
    sourceId: "meet_demo:proposed",
    studentId: "s1",
    kind: "meeting.proposed",
    authorPersonId: null,
    authorLabel: "Casework system",
    summary: "Meeting proposed for 2026-06-12",
    body: "Casey Liu proposed an annual review IEP meeting for Annie Kowalski.",
    tone: "accent",
    publishedAt: postAt(120),
  },
  {
    id: "plugin-meetings:meet_demo:notice",
    sourcePlugin: "plugin-meetings",
    sourceId: "meet_demo:notice",
    studentId: "s1",
    kind: "meeting.notice-sent",
    authorPersonId: null,
    authorLabel: "Casework system",
    summary: "Notice of meeting sent",
    body: "Notice of meeting sent to Pat Rivera per IDEA §300.322. Family has 5 days to acknowledge before the team may convene.",
    citations: ["IDEA §300.322"],
    tone: "info",
    publishedAt: postAt(110),
  },
  {
    id: "plugin-meetings:meet_demo:held",
    sourcePlugin: "plugin-meetings",
    sourceId: "meet_demo:held",
    studentId: "s1",
    kind: "meeting.convened",
    authorPersonId: null,
    authorLabel: "Casey Liu",
    summary: "Meeting convened",
    body: "The team met to discuss Annie's IEP. Attendance was recorded and decisions captured during convene.",
    tone: "success",
    publishedAt: postAt(60),
  },
  {
    id: "plugin-meetings:dec:dec_1",
    sourcePlugin: "plugin-meetings",
    sourceId: "dec:dec_1",
    studentId: "s1",
    kind: "meeting.decision",
    authorPersonId: "cm1",
    summary: "Decision recorded — annual goals",
    body: "Adopt the revised goals package as drafted.",
    tone: "accent",
    publishedAt: postAt(55),
  },
  {
    id: "plugin-meetings:meet_demo:finalized",
    sourcePlugin: "plugin-meetings",
    sourceId: "meet_demo:finalized",
    studentId: "s1",
    kind: "meeting.finalized",
    authorPersonId: null,
    authorLabel: "Compliance system",
    summary: "Meeting finalized — IEP active",
    body: "Required signatures collected. Prior Written Notice drafted automatically. The IEP from this meeting is now the active record for Annie.",
    tone: "success",
    publishedAt: postAt(15),
  },
];

const PEOPLE = new Map([["cm1", "Casey Liu"]]);
const PEOPLE_KINDS = new Map([["cm1", "case_manager"]]);

const meta: Meta<typeof AuditTrail> = {
  title: "Meetings/AuditTrail",
  component: AuditTrail,
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj<typeof AuditTrail>;

export const Narrative: Story = {
  args: {
    posts: POSTS,
    peopleIndex: PEOPLE,
    peopleKindIndex: PEOPLE_KINDS,
  },
};

export const Empty: Story = {
  args: {
    posts: [],
    peopleIndex: PEOPLE,
    peopleKindIndex: PEOPLE_KINDS,
  },
};
