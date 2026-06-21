import type { Meta, StoryObj } from "@storybook/react";
import { DocumentCard } from "./DocumentCard.js";

const meta: Meta<typeof DocumentCard> = {
  title: "Primitives/DocumentCard",
  component: DocumentCard,
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj<typeof DocumentCard>;

export const PwnDraftedAwaitingSend: Story = {
  args: {
    id: "pwn-1",
    kind: "PWN",
    sequenceNumber: 1,
    title: "Prior Written Notice",
    citation: "§300.503",
    statusLabel: "Drafted, awaiting send",
    statusTone: "warn",
    summary: "Three required fields are filled. Send when ready.",
    defaultOpen: true,
    fields: [
      {
        label: "Nature of the action",
        value: "Propose adopting consultative model for OT.",
      },
      {
        label: "Rationale",
        value: "Q3 progress data + most recent OT eval (12th percentile).",
      },
      {
        label: "Other options considered",
        value: "Pull-out OT, no change.",
      },
    ],
    roster: [
      {
        id: "fam1",
        label: "Parent / guardian",
        personName: "Pat Rivera",
        state: "Awaiting",
        tone: "warn",
      },
    ],
  },
};

export const ConsentGranted: Story = {
  args: {
    id: "consent-1",
    kind: "CONSENT",
    title: "Initial evaluation",
    citation: "§300.300",
    statusLabel: "Granted",
    statusTone: "success",
    summary: "Family granted consent on 2026-04-12.",
    defaultOpen: false,
    roster: [
      {
        id: "fam1",
        label: "Parent / guardian",
        personName: "Pat Rivera",
        state: "Signed — Agree",
        tone: "success",
        at: "2026-04-12T10:30:00Z",
      },
    ],
  },
};

export const SignedIepInProgress: Story = {
  args: {
    id: "iep-1",
    kind: "IEP",
    title: "Signed IEP — 2026-05-25 review",
    citation: "§300.321 · §300.323",
    statusLabel: "2 of 3 signed",
    statusTone: "accent",
    summary: "Signatures collecting. Sped teacher remains.",
    defaultOpen: true,
    roster: [
      {
        id: "fam1",
        label: "Parent / guardian",
        personName: "Pat Rivera",
        state: "Signed — Agree",
        tone: "success",
        at: "2026-05-25T14:20:00Z",
      },
      {
        id: "lea1",
        label: "LEA representative",
        personName: "Avery Singh",
        state: "Signed — Agree",
        tone: "success",
        at: "2026-05-25T14:21:00Z",
      },
      {
        id: "set1",
        label: "Special-ed teacher",
        personName: "Sam Davies",
        state: "Awaiting",
        tone: "warn",
      },
    ],
  },
};

export const ConsentDenied: Story = {
  args: {
    id: "consent-2",
    kind: "CONSENT",
    title: "Initial services",
    citation: "§300.300(b)",
    statusLabel: "Denied",
    statusTone: "danger",
    summary:
      "Family declined consent. Services cannot begin; team should revisit at the next meeting.",
    defaultOpen: false,
    roster: [
      {
        id: "fam1",
        label: "Parent / guardian",
        personName: "Pat Rivera",
        state: "Denied",
        tone: "danger",
        at: "2026-05-20T09:10:00Z",
      },
    ],
  },
};
