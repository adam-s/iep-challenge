import type { Meta, StoryObj } from "@storybook/react";
import { PersonRow } from "./PersonRow.js";

const meta: Meta<typeof PersonRow> = {
  title: "Primitives/PersonRow",
  component: PersonRow,
  parameters: { layout: "padded" },
  argTypes: {
    variant: { control: "select", options: ["flat", "card", "list"] },
    density: { control: "select", options: ["comfortable", "compact"] },
  },
};

export default meta;
type Story = StoryObj<typeof PersonRow>;

const CASEY = { id: "cm1", displayName: "Casey Liu", role: "Case manager" };
const PAT = { id: "fam1", displayName: "Pat Rivera", role: "Parent / guardian" };
const AVERY = { id: "adm1", displayName: "Avery Singh", role: "Administrator" };

export const Default: Story = {
  args: { person: CASEY },
  render: (args) => (
    <div style={{ width: 480 }}>
      <PersonRow {...args} />
    </div>
  ),
};

export const Card: Story = {
  args: { person: CASEY, variant: "card" },
  render: (args) => (
    <div style={{ width: 480 }}>
      <PersonRow {...args} />
    </div>
  ),
};

export const WithTrailingTimestamp: Story = {
  args: {
    person: CASEY,
    variant: "card",
    trailing: <span style={{ fontSize: 11, color: "var(--ui-muted)" }}>May 23, 2026</span>,
  },
  render: (args) => (
    <div style={{ width: 480 }}>
      <PersonRow {...args} />
    </div>
  ),
};

export const WithLeadingStatusDot: Story = {
  args: {
    person: CASEY,
    variant: "card",
    leading: (
      <span
        aria-hidden
        style={{
          display: "inline-block",
          width: 16,
          height: 16,
          borderRadius: 999,
          background: "var(--ui-accent)",
          border: "1.5px solid var(--ui-accent)",
        }}
      />
    ),
    trailing: <span style={{ fontSize: 11, color: "var(--ui-muted)" }}>signed May 23</span>,
  },
  render: (args) => (
    <div style={{ width: 480 }}>
      <PersonRow {...args} />
    </div>
  ),
};

export const WithBody: Story = {
  args: {
    person: CASEY,
    variant: "card",
    body: (
      <p
        style={{
          color: "var(--ui-ink)",
          fontSize: "var(--ui-text-body)",
          lineHeight: "var(--ui-text-body-leading)",
        }}
      >
        Increase OT pull-out to 60 min/wk; add fine-motor goal.
      </p>
    ),
    trailing: (
      <span style={{ fontSize: 11, color: "var(--ui-subtle)" }}>May 23, 2026</span>
    ),
  },
  render: (args) => (
    <div style={{ width: 520 }}>
      <PersonRow {...args} />
    </div>
  ),
};

export const Compact: Story = {
  args: { person: CASEY, variant: "flat", density: "compact" },
  render: (args) => (
    <div style={{ width: 480 }}>
      <PersonRow {...args} />
    </div>
  ),
};

export const InList: Story = {
  render: () => (
    <ul
      style={{
        width: 480,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <PersonRow as="li" variant="card" person={CASEY} trailing="signed" />
      <PersonRow as="li" variant="card" person={PAT} trailing="pending" />
      <PersonRow as="li" variant="card" person={AVERY} trailing="signed" />
    </ul>
  ),
};
