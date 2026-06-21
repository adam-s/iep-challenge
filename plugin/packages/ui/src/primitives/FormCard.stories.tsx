import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "./Button.js";
import { ButtonBar, Field, FormError, TextInput } from "./Form.js";
import { FormCard } from "./FormCard.js";

const meta: Meta<typeof FormCard> = {
  title: "Primitives/FormCard",
  component: FormCard,
};
export default meta;

type Story = StoryObj<typeof FormCard>;

export const Default: Story = {
  render: () => (
    <FormCard onSubmit={(e) => e.preventDefault()}>
      <Field label="Display name" required>
        <TextInput placeholder="e.g. Sam Davies" />
      </Field>
      <ButtonBar>
        <Button type="submit" variant="subtle">
          Add staff member
        </Button>
      </ButtonBar>
    </FormCard>
  ),
};

export const WithError: Story = {
  render: () => (
    <FormCard onSubmit={(e) => e.preventDefault()}>
      <Field label="Display name" required>
        <TextInput placeholder="e.g. Sam Davies" />
      </Field>
      <FormError error="Display name is required." />
      <ButtonBar>
        <Button type="submit" variant="subtle">
          Add staff member
        </Button>
      </ButtonBar>
    </FormCard>
  ),
};

export const WithCancelAndSubmit: Story = {
  render: () => (
    <FormCard onSubmit={(e) => e.preventDefault()}>
      <Field label="Display name" required>
        <TextInput placeholder="e.g. Sam Davies" />
      </Field>
      <ButtonBar align="between">
        <span style={{ fontSize: 12, color: "var(--ui-muted)" }}>
          5 fields complete
        </span>
        <span className="flex items-center gap-2">
          <Button variant="outline">Cancel</Button>
          <Button type="submit" variant="subtle">
            Save
          </Button>
        </span>
      </ButtonBar>
    </FormCard>
  ),
};
