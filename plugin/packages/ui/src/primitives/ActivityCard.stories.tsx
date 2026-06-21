import type { Meta, StoryObj } from "@storybook/react";
import { ActivityCard } from "./ActivityCard.js";

const meta: Meta<typeof ActivityCard> = {
  title: "Primitives/ActivityCard",
  component: ActivityCard,
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj<typeof ActivityCard>;

export const Decision: Story = {
  args: {
    id: "p1",
    authorName: "Casey Liu",
    authorRole: "case manager",
    at: new Date(Date.now() - 5 * 60_000).toISOString(),
    kind: "DECISION",
    tone: "accent",
    summary: "Decision recorded — explanation",
    body: "Most recent OT eval (Apr) shows fine-motor at the 12th percentile.",
  },
};

export const SystemPostWithCitations: Story = {
  args: {
    id: "p2",
    authorName: "Casework system",
    authorRole: "automation",
    at: new Date(Date.now() - 30 * 60_000).toISOString(),
    kind: "NOTICE",
    tone: "info",
    summary: "Notice of meeting sent to family",
    body: "10-day window opened. Parent acknowledgement required before convening.",
    citations: ["IDEA §300.322"],
  },
};

export const Consent: Story = {
  args: {
    id: "p3",
    authorName: "Pat Rivera",
    authorRole: "family",
    at: new Date(Date.now() - 2 * 3600_000).toISOString(),
    kind: "CONSENT",
    tone: "success",
    summary: "Consent — initial evaluation",
    body: "Family granted consent for the initial evaluation.",
    citations: ["IDEA §300.300"],
  },
};

export const WithDrill: Story = {
  args: {
    id: "p4",
    authorName: "Casey Liu",
    authorRole: "case manager",
    at: new Date(Date.now() - 3 * 86400_000).toISOString(),
    kind: "MEETING",
    tone: "accent",
    summary: "Meeting proposed for 2026-06-12",
    body: "Annual review meeting proposed; pending family acknowledgement.",
    drillRoute: "/meetings/m1",
  },
};

export const Pinned: Story = {
  args: {
    id: "p5",
    authorName: "Avery Singh",
    authorRole: "administrator",
    at: new Date(Date.now() - 20 * 60_000).toISOString(),
    kind: "ANNOUNCEMENT",
    tone: "warn",
    summary: "District holiday next Monday",
    body: "Spring observance — no meetings scheduled district-wide on 2026-04-02.",
    pinned: true,
  },
};
