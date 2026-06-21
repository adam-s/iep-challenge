import type { Meta, StoryObj } from "@storybook/react";
import { DayTimeline } from "./DayTimeline.js";

const meta: Meta<typeof DayTimeline> = {
  title: "Primitives/DayTimeline",
  component: DayTimeline,
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div
        style={{
          width: 320,
          background: "var(--ui-surface)",
          border: "1px solid var(--ui-hairline)",
          borderRadius: "var(--ui-radius-md)",
          padding: 12,
        }}
      >
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof DayTimeline>;

const today = new Date();
const at = (h: number, m: number): string => {
  const d = new Date(today);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};

export const ThreeMeetings: Story = {
  args: {
    events: [
      {
        id: "ev-1",
        href: "#",
        startAt: at(9, 0),
        durationMinutes: 60,
        title: "Annie K. — Annual ARD",
        subtitle: "4 attendees",
        tone: "accent",
      },
      {
        id: "ev-2",
        href: "#",
        startAt: at(11, 0),
        durationMinutes: 45,
        title: "Marco R. — Re-evaluation",
        subtitle: "3 attendees",
        tone: "warn",
      },
      {
        id: "ev-3",
        href: "#",
        startAt: at(14, 0),
        durationMinutes: 30,
        title: "Tia B. — Mediation",
        subtitle: "2 attendees · overdue",
        tone: "danger",
      },
    ],
  },
};

export const Empty: Story = {
  args: {
    events: [],
    emptyMessage: "No meetings scheduled today.",
  },
};
