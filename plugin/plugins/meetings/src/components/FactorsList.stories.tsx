import type { Meta, StoryObj } from "@storybook/react";
import { FactorsList } from "./FactorsList.js";

const meta: Meta<typeof FactorsList> = {
  title: "Meetings/FactorsList",
  component: FactorsList,
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj<typeof FactorsList>;

const factors = [
  {
    id: "behavior",
    label:
      "Behavior that impedes learning — does the team need to consider strategies (including PBIS)?",
    considered: true,
  },
  {
    id: "limited_english",
    label:
      "Limited English proficiency — does the team need to consider language needs?",
    considered: true,
  },
  {
    id: "blind_visually_impaired",
    label: "Blind or visually impaired — does the team need to consider Braille?",
    considered: false,
  },
  {
    id: "communication_needs",
    label:
      "Communication needs — does the team need to consider language + mode (especially for deaf/hard-of-hearing students)?",
    considered: false,
  },
  {
    id: "assistive_tech",
    label: "Assistive technology — does the student need AT devices or services?",
    considered: false,
  },
];

export const ReadOnly: Story = {
  args: { rows: factors },
};

export const Interactive: Story = {
  args: {
    rows: factors,
    onToggle: (_id, _considered) => {
      // No-op handler — the story demonstrates the visual; check
      // the Actions tab in Storybook for the captured toggle calls.
    },
  },
};

export const Empty: Story = {
  args: { rows: [] },
};
