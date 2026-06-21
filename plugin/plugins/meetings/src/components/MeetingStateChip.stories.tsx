import type { Meta, StoryObj } from "@storybook/react";
import { MeetingStateChip } from "./MeetingStateChip.js";
import { MEETING_STATES } from "../tables.js";

const meta: Meta<typeof MeetingStateChip> = {
  title: "Meetings/MeetingStateChip",
  component: MeetingStateChip,
  parameters: { layout: "centered" },
  argTypes: {
    state: { control: "select", options: MEETING_STATES },
  },
};

export default meta;
type Story = StoryObj<typeof MeetingStateChip>;

export const Proposed: Story = { args: { state: "proposed" } };
export const NoticePending: Story = { args: { state: "notice_pending" } };
export const InMeeting: Story = { args: { state: "in_meeting" } };
export const Reconciled: Story = { args: { state: "reconciled" } };
export const Finalized: Story = { args: { state: "finalized_locked" } };

export const AllStates: Story = {
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {MEETING_STATES.map((s) => (
        <MeetingStateChip key={s} state={s} />
      ))}
    </div>
  ),
};
