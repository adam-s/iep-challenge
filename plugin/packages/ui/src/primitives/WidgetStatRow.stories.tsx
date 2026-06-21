import type { Meta, StoryObj } from "@storybook/react";
import { WidgetStatRow } from "./WidgetStatRow.js";

const meta: Meta<typeof WidgetStatRow> = {
  title: "Primitives/WidgetStatRow",
  component: WidgetStatRow,
  parameters: { layout: "centered" },
};
export default meta;
type Story = StoryObj<typeof WidgetStatRow>;

export const SingleRow: Story = {
  args: { label: "Total people", value: "30" },
};

export const Stack: Story = {
  render: () => (
    <ul style={{ width: 240 }} className="flex flex-col gap-2">
      <WidgetStatRow label="Total people" value="30" />
      <WidgetStatRow label="Distinct roles" value="9" />
      <WidgetStatRow label="Filtered showing" value="12" />
    </ul>
  ),
};
