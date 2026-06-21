import type { Meta, StoryObj } from "@storybook/react";
import { SummaryStat } from "./SummaryStat.js";

const meta: Meta<typeof SummaryStat> = {
  title: "Primitives/SummaryStat",
  component: SummaryStat,
  parameters: { layout: "centered" },
  args: { label: "Attended", value: "4 of 4" },
  argTypes: {
    tone: {
      control: "select",
      options: ["neutral", "accent", "warn", "danger"],
    },
    layout: { control: "select", options: ["inline", "stacked"] },
  },
};

export default meta;
type Story = StoryObj<typeof SummaryStat>;

export const Inline: Story = {
  args: { label: "Attended", value: "4 of 4" },
};

export const InlineAccent: Story = {
  args: { label: "Decisions", value: "3 by Casey Liu", tone: "accent" },
};

export const InlineDanger: Story = {
  args: { label: "Overdue", value: "3", tone: "danger" },
};

export const Stacked: Story = {
  args: {
    label: "Active meetings",
    value: "12",
    hint: "across 5 case managers",
    layout: "stacked",
  },
};

export const StackedDangerKPI: Story = {
  args: {
    label: "Notice overdue",
    value: "1",
    hint: "5-day clock running with no notice sent",
    tone: "danger",
    layout: "stacked",
  },
};
