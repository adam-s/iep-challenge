import type { Meta, StoryObj } from "@storybook/react";
import { ViewsTabs } from "./ViewsTabs.js";

const meta: Meta<typeof ViewsTabs> = {
  title: "Primitives/ViewsTabs",
  component: ViewsTabs,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof ViewsTabs>;

export const ListPageViews: Story = {
  args: {
    label: "Views",
    tabs: [
      { id: "all", label: "All staff", active: true, onClick: () => {} },
      { id: "recent", label: "Recently added", active: false, onClick: () => {} },
      { id: "cm", label: "Case managers", active: false, onClick: () => {} },
    ],
    newViewLabel: "+ View",
    onNewView: () => {},
  },
};

export const DetailRecordTabs: Story = {
  args: {
    label: "Cases",
    tabs: [
      {
        id: "a",
        label: "Annie Kowalski",
        active: true,
        href: "/students/s1",
        closable: true,
      },
      {
        id: "b",
        label: "Yuki Sandoval",
        active: false,
        href: "/students/s2",
        closable: true,
      },
      {
        id: "c",
        label: "Noah Bennett",
        active: false,
        href: "/students/s3",
        closable: true,
      },
    ],
  },
};
