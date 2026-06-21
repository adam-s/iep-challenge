import type { Meta, StoryObj } from "@storybook/react";
import { Calendar, Inbox as InboxIcon, Users } from "lucide-react";
import { EmptyState } from "./EmptyState.js";

const meta: Meta<typeof EmptyState> = {
  title: "Primitives/EmptyState",
  component: EmptyState,
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj<typeof EmptyState>;

/** Legacy single-block layout — bare children, no title. */
export const Plain: Story = {
  args: {
    children: "No meetings on your caseload yet.",
  },
  render: (args) => (
    <div style={{ width: 480 }}>
      <EmptyState {...args} />
    </div>
  ),
};

/** UX5 structured anatomy — icon + title + description + action. */
export const Structured: Story = {
  args: {
    icon: Calendar,
    title: "No meetings on your caseload yet",
    description:
      "When the team schedules an IEP meeting, it will land here. In development you can hit the seed endpoint to populate sample data.",
    action: (
      <a href="/api/meetings/seed" style={{ color: "var(--ui-accent)" }}>
        Populate sample data →
      </a>
    ),
  },
  render: (args) => (
    <div style={{ width: 540 }}>
      <EmptyState {...args} />
    </div>
  ),
};

/** Structured without an icon — title and description only. */
export const StructuredNoIcon: Story = {
  args: {
    title: "No students match this filter",
    description: "Clear or widen the filter to see more of your caseload.",
  },
  render: (args) => (
    <div style={{ width: 540 }}>
      <EmptyState {...args} />
    </div>
  ),
};

/** Persona-gated surface — Outlook-style "wrong scope" framing. */
export const PersonaGated: Story = {
  args: {
    icon: Users,
    title: "Roster view for family is on the roadmap",
    description:
      "You're signed in as a family persona. No student-relationship edges are seeded for this persona yet, so the roster has nothing to render.",
    action: (
      <a href="/admin/persona" style={{ color: "var(--ui-accent)" }}>
        Switch persona →
      </a>
    ),
  },
  render: (args) => (
    <div style={{ width: 540 }}>
      <EmptyState {...args} />
    </div>
  ),
};

/** Inbox-style empty state — what /feed renders when no threads. */
export const InboxNoPersona: Story = {
  args: {
    icon: InboxIcon,
    title: "No persona is active",
    description:
      "Sign in or pick a persona so the inbox knows whose messages to show.",
    action: (
      <a href="/admin/persona" style={{ color: "var(--ui-accent)" }}>
        Switch persona →
      </a>
    ),
  },
  render: (args) => (
    <div style={{ width: 540 }}>
      <EmptyState {...args} />
    </div>
  ),
};

/** Backward-compat: legacy WithCTA shape still works. */
export const WithCTA: Story = {
  args: {
    children: (
      <>
        No students linked to you yet. Hit{" "}
        <a href="/api/meetings/seed" style={{ color: "var(--ui-accent)" }}>
          /api/meetings/seed
        </a>{" "}
        in dev to populate sample data.
      </>
    ),
  },
  render: (args) => (
    <div style={{ width: 520 }}>
      <EmptyState {...args} />
    </div>
  ),
};
