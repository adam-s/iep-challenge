import type { Meta, StoryObj } from "@storybook/react";
import { CalendarDays, FileCheck2, Flag, Gavel, PenLine } from "lucide-react";
import { Timeline, type TimelineEvent } from "./Timeline.js";

const meta: Meta<typeof Timeline> = {
  title: "Primitives/Timeline",
  component: Timeline,
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj<typeof Timeline>;

const ASOF = new Date("2026-05-23T12:00:00Z");

const TYPICAL_EVENTS: TimelineEvent[] = [
  {
    id: "e1",
    at: "2026-05-20T09:00:00Z",
    label: "May 2026 ARD proposed",
    detail: "Meeting record opened; team to be invited.",
    status: "complete",
    icon: CalendarDays,
  },
  {
    id: "e2",
    at: "2026-05-21T10:00:00Z",
    label: "Notice sent",
    detail: "5-day notice clock started (IDEA 34 CFR §300.322).",
    status: "complete",
    icon: FileCheck2,
  },
  {
    id: "e3",
    at: "2026-05-24T10:00:00Z",
    label: "Convene",
    detail: "Team scheduled to gather.",
    status: "current",
    icon: CalendarDays,
  },
  {
    id: "e4",
    at: "2026-05-25T10:00:00Z",
    label: "Finalize IEP",
    detail: "After the meeting: reach consensus, collect signatures.",
    status: "upcoming",
    icon: Gavel,
  },
  {
    id: "e5",
    at: "2027-12-28T00:00:00Z",
    label: "Triennial reevaluation due",
    detail: "IDEA requires a reevaluation at least once every 3 years.",
    status: "upcoming",
    icon: PenLine,
  },
];

export const Default: Story = {
  args: { events: TYPICAL_EVENTS, asOf: ASOF },
};

export const WithOverdue: Story = {
  args: {
    events: [
      ...TYPICAL_EVENTS.slice(0, 2),
      {
        ...TYPICAL_EVENTS[2],
        status: "overdue",
        label: "Convene overdue",
        at: "2026-05-21T10:00:00Z",
      } as TimelineEvent,
      ...TYPICAL_EVENTS.slice(3),
    ],
    asOf: ASOF,
  },
};

export const Clickable: Story = {
  args: {
    events: TYPICAL_EVENTS,
    asOf: ASOF,
    onEventClick: (event) => {
      // Storybook Actions tab will capture the call.
      void event;
    },
  },
};

export const Empty: Story = {
  args: {
    events: [],
    emptyLabel: "No IEP events recorded yet.",
  },
};

export const SingleEvent: Story = {
  args: {
    events: [
      {
        id: "single",
        at: "2026-05-23T10:00:00Z",
        label: "Finalized",
        detail: "Plan locked.",
        status: "complete",
        icon: Flag,
      },
    ],
    asOf: ASOF,
  },
};
