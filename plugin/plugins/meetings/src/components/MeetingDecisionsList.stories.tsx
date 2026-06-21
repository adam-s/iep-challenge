import type { Meta, StoryObj } from "@storybook/react";
import { MeetingDecisionsList } from "./MeetingDecisionsList.js";

const meta: Meta<typeof MeetingDecisionsList> = {
  title: "Meetings/MeetingDecisionsList",
  component: MeetingDecisionsList,
  parameters: { layout: "padded" },
  args: {
    displayNameOf: (id: string) =>
      ({
        cm1: "Casey Liu",
        adm1: "Avery Singh",
        fam1: "Pat Rivera",
      })[id] ?? id,
  },
};

export default meta;
type Story = StoryObj<typeof MeetingDecisionsList>;

export const TypicalMeeting: Story = {
  args: {
    decisions: [
      {
        id: "d1",
        meetingId: "meet_x",
        authorPersonId: "cm1",
        body: "Increase OT pull-out to 60 min/wk; add fine-motor goal.",
        topic: "proposed action",
        createdAt: "2026-05-23T10:30:00Z",
        updatedAt: null,
      },
      {
        id: "d2",
        meetingId: "meet_x",
        authorPersonId: "cm1",
        body: "Most recent OT eval (Apr) shows fine-motor at the 12th percentile.",
        topic: "explanation",
        createdAt: "2026-05-23T10:32:00Z",
        updatedAt: null,
      },
      {
        id: "d3",
        meetingId: "meet_x",
        authorPersonId: "adm1",
        body: "Considered push-in only; team agreed pull-out gives focused practice.",
        topic: "other options",
        createdAt: "2026-05-23T10:40:00Z",
        updatedAt: null,
      },
    ],
  },
};

export const Empty: Story = {
  args: {
    decisions: [],
    emptyHint: "No decisions recorded yet. The case manager records decisions during the meeting.",
  },
};
