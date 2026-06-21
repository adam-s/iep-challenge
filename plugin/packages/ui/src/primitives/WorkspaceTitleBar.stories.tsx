import type { Meta, StoryObj } from "@storybook/react";
import { Badge } from "./Badge.js";
import { Button } from "./Button.js";
import { WorkspaceTitleBar } from "./WorkspaceTitleBar.js";

const meta: Meta<typeof WorkspaceTitleBar> = {
  title: "Primitives/WorkspaceTitleBar",
  component: WorkspaceTitleBar,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof WorkspaceTitleBar>;

export const ListPageTitle: Story = {
  args: {
    icon: "👥",
    title: "Staff directory",
    meta: <span>30 people across 9 roles · District directory</span>,
    actions: (
      <>
        <Button variant="outline" size="sm">
          Export
        </Button>
        <Button variant="solid" size="sm">
          + Add staff
        </Button>
      </>
    ),
  },
};

export const DetailPageTitle: Story = {
  args: {
    icon: "📋",
    title: "Annie Kowalski",
    meta: (
      <>
        <span>IEP case · Student s1 · Grade 3 · English</span>
        <Badge tone="success" appearance="subtle" size="md">
          Team complete
        </Badge>
      </>
    ),
    actions: (
      <>
        <Button variant="outline" size="sm">
          + Follow
        </Button>
        <Button variant="outline" size="sm">
          Schedule
        </Button>
        <Button variant="solid" size="sm">
          Send PWN
        </Button>
      </>
    ),
  },
};

export const Minimal: Story = {
  args: {
    icon: "☀️",
    title: "Today",
  },
};
