import type { Meta, StoryObj } from "@storybook/react";
import { PageHeader } from "./PageHeader.js";
import { Avatar } from "./primitives/Avatar.js";

const meta: Meta<typeof PageHeader> = {
  title: "Primitives/PageHeader",
  component: PageHeader,
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj<typeof PageHeader>;

export const Minimal: Story = {
  args: { title: "Meetings" },
};

export const WithEyebrowAndDescription: Story = {
  args: {
    eyebrow: "TODAY",
    title: "Good morning, Casey",
    description: "Your caseload — where each child is in their ARD lifecycle today.",
  },
};

export const WithActions: Story = {
  args: {
    title: "Broadcasts",
    description: "One-to-many threads created from createBroadcast or ingestEvent",
    actions: (
      <button
        type="button"
        style={{
          background: "var(--ui-accent)",
          color: "var(--ui-surface)",
          border: "none",
          padding: "8px 16px",
          borderRadius: 6,
          fontSize: 14,
          fontWeight: 500,
          cursor: "pointer",
        }}
      >
        New broadcast
      </button>
    ),
  },
};

export const WithBreadcrumb: Story = {
  args: {
    breadcrumb: (
      <a href="#" style={{ color: "var(--ui-muted)" }}>
        ← Students
      </a>
    ),
    title: "Zara Brooks",
    description: "Grade 8 · Home language: English · FIE completed Dec 28, 2024",
  },
};

export const WithLeadingAndChips: Story = {
  args: {
    breadcrumb: (
      <a href="#" style={{ color: "var(--ui-muted)" }}>
        ← Students
      </a>
    ),
    leading: <Avatar name="Zara Brooks" seed="s30" size={40} />,
    title: "Zara Brooks",
    description: "Grade 8 · Home language: English · FIE completed Dec 28, 2024",
    chips: (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          padding: "2px 10px",
          borderRadius: 999,
          background: "var(--ui-accent-soft)",
          color: "var(--ui-accent)",
          border: "1px solid var(--ui-accent-soft-border)",
          fontSize: 11,
          fontWeight: 500,
        }}
      >
        Case manager
      </span>
    ),
  },
};

export const AllSlotsAtOnce: Story = {
  args: {
    breadcrumb: (
      <a href="#" style={{ color: "var(--ui-muted)" }}>
        ← Students
      </a>
    ),
    leading: <Avatar name="Zara Brooks" seed="s30" size={40} />,
    eyebrow: "STUDENT",
    title: "Zara Brooks",
    description: "Grade 8 · Home language: English · FIE completed Dec 28, 2024",
    chips: (
      <>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "2px 10px",
            borderRadius: 999,
            background: "var(--ui-accent-soft)",
            color: "var(--ui-accent)",
            border: "1px solid var(--ui-accent-soft-border)",
            fontSize: 11,
            fontWeight: 500,
          }}
        >
          Case manager
        </span>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "2px 10px",
            borderRadius: 999,
            background: "var(--ui-accent-soft)",
            color: "var(--ui-accent)",
            border: "1px solid var(--ui-accent-soft-border)",
            fontSize: 11,
            fontWeight: 500,
          }}
        >
          Family
        </span>
      </>
    ),
    actions: (
      <button
        type="button"
        style={{
          background: "var(--ui-accent)",
          color: "var(--ui-surface)",
          border: "none",
          padding: "8px 16px",
          borderRadius: 6,
          fontSize: 14,
          fontWeight: 500,
          cursor: "pointer",
        }}
      >
        Edit student
      </button>
    ),
  },
};
