import type { Meta, StoryObj } from "@storybook/react";
import { StatusDot } from "./StatusDot.js";

const meta: Meta<typeof StatusDot> = {
  title: "Primitives/StatusDot",
  component: StatusDot,
};
export default meta;

type Story = StoryObj<typeof StatusDot>;

export const AllTones: Story = {
  render: () => (
    <div className="flex flex-col gap-2 text-sm">
      {(
        ["neutral", "accent", "success", "warn", "danger", "info"] as const
      ).map((tone) => (
        <div key={tone} className="flex items-center gap-2">
          <StatusDot tone={tone} title={tone} />
          <span>{tone}</span>
        </div>
      ))}
    </div>
  ),
};

export const InListRow: Story = {
  render: () => (
    <ul className="flex flex-col gap-1 text-sm">
      <li className="flex items-center gap-2">
        <StatusDot tone="danger" title="Missing case manager" />
        <span>Bea Park · Grade 5</span>
      </li>
      <li className="flex items-center gap-2">
        <StatusDot tone="warn" title="No teacher" />
        <span>Annie Kowalski · Grade 3</span>
      </li>
      <li className="flex items-center gap-2">
        <StatusDot tone="success" title="Team complete" />
        <span>Marco Reyes · Grade 5</span>
      </li>
    </ul>
  ),
};
