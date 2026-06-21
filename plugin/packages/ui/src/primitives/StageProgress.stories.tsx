import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "./Button.js";
import { StageProgress, type Stage } from "./StageProgress.js";

const IEP_STAGES: readonly Stage[] = [
  { id: "referral", label: "Referral", status: "complete" },
  { id: "consent", label: "Eval consent", status: "complete" },
  { id: "evaluation", label: "Evaluation", status: "complete" },
  { id: "eligibility", label: "Eligibility", status: "complete" },
  { id: "drafting", label: "Drafting IEP", status: "active" },
  { id: "meeting", label: "IEP meeting", status: "upcoming" },
  { id: "impl", label: "Implementation", status: "upcoming" },
  { id: "active", label: "Active IEP", status: "upcoming" },
  { id: "review", label: "Annual review", status: "upcoming" },
];

const meta: Meta<typeof StageProgress> = {
  title: "Primitives/StageProgress",
  component: StageProgress,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof StageProgress>;

export const FullIepCycle: Story = {
  args: {
    stages: IEP_STAGES,
    cta: (
      <Button variant="subtle" size="sm">
        Mark stage complete
      </Button>
    ),
  },
};

export const FirstStage: Story = {
  args: {
    stages: [
      { id: "referral", label: "Referral", status: "active" },
      { id: "consent", label: "Eval consent", status: "upcoming" },
      { id: "evaluation", label: "Evaluation", status: "upcoming" },
    ],
  },
};

export const Complete: Story = {
  args: {
    stages: IEP_STAGES.map((s) => ({ ...s, status: "complete" })),
  },
};
