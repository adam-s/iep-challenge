import type { Meta, StoryObj } from "@storybook/react";
import { BreakdownRow } from "./BreakdownRow.js";
import { WidgetCard } from "./WidgetCard.js";
import { WidgetStatRow } from "./WidgetStatRow.js";

const meta: Meta<typeof WidgetCard> = {
  title: "Primitives/WidgetCard",
  component: WidgetCard,
  parameters: { layout: "centered" },
};
export default meta;
type Story = StoryObj<typeof WidgetCard>;

export const Stats: Story = {
  args: {
    title: "Directory stats",
    children: (
      <ul className="flex flex-col gap-2">
        <WidgetStatRow label="Total people" value="30" />
        <WidgetStatRow label="Distinct roles" value="9" />
        <WidgetStatRow label="Filtered showing" value="12" />
      </ul>
    ),
  },
  decorators: [(Story) => <div style={{ width: 256 }}><Story /></div>],
};

export const BreakdownsWithSubtitle: Story = {
  args: {
    title: "Status breakdown",
    subtitle: "Across the full roster",
    children: (
      <ul className="flex flex-col gap-1.5">
        <BreakdownRow label="Missing CM" count={3} total={30} tone="danger" />
        <BreakdownRow label="Missing teacher" count={4} total={30} tone="warn" />
        <BreakdownRow label="Team complete" count={23} total={30} tone="success" />
      </ul>
    ),
  },
  decorators: [(Story) => <div style={{ width: 256 }}><Story /></div>],
};
