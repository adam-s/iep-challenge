import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "./Button.js";

const meta: Meta<typeof Button> = {
  title: "Primitives/Button",
  component: Button,
  parameters: { layout: "centered" },
  args: { children: "Save" },
  argTypes: {
    variant: {
      control: "select",
      options: ["solid", "outline"],
    },
    size: { control: "select", options: ["sm", "md"] },
    loading: { control: "boolean" },
    disabled: { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Solid: Story = { args: { variant: "solid" } };
export const Outline: Story = { args: { variant: "outline" } };
export const SizeSmall: Story = { args: { variant: "solid", size: "sm" } };
export const Loading: Story = { args: { variant: "solid", loading: true } };
export const Disabled: Story = { args: { variant: "solid", disabled: true } };
