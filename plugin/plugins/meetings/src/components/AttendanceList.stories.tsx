import type { Meta, StoryObj } from "@storybook/react";
import { AttendanceList } from "./AttendanceList.js";

const meta: Meta<typeof AttendanceList> = {
  title: "Meetings/AttendanceList",
  component: AttendanceList,
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj<typeof AttendanceList>;

export const FullAttendance: Story = {
  args: {
    rows: [
      {
        personId: "fam1",
        displayName: "Pat Rivera",
        requiredRole: "parent",
        attendedAt: "2026-05-23T10:00:00Z",
      },
      {
        personId: "adm1",
        displayName: "Avery Singh",
        requiredRole: "lea_representative",
        attendedAt: "2026-05-23T10:00:00Z",
      },
      {
        personId: "spt1",
        displayName: "Marcus Chen",
        requiredRole: "special_ed_teacher",
        attendedAt: "2026-05-23T10:00:00Z",
      },
      {
        personId: "get1",
        displayName: "Tia Brooks",
        requiredRole: "gen_ed_teacher",
        attendedAt: "2026-05-23T10:00:00Z",
      },
    ],
  },
};

export const PartialAttendance: Story = {
  args: {
    rows: [
      {
        personId: "fam1",
        displayName: "Pat Rivera",
        requiredRole: "parent",
        attendedAt: "2026-05-23T10:00:00Z",
      },
      {
        personId: "adm1",
        displayName: "Avery Singh",
        requiredRole: "lea_representative",
        attendedAt: null,
      },
      {
        personId: "spt1",
        displayName: "Marcus Chen",
        requiredRole: "special_ed_teacher",
        attendedAt: null,
      },
    ],
  },
};

export const Empty: Story = {
  args: { rows: [] },
};
