import type { Meta, StoryObj } from "@storybook/react";
import { PersonaGate } from "./PersonaGate.js";

const meta: Meta<typeof PersonaGate> = {
  title: "Primitives/PersonaGate",
  component: PersonaGate,
};
export default meta;

type Story = StoryObj<typeof PersonaGate>;

const adminPersona = {
  id: "adm1",
  kind: "administrator",
  displayName: "Avery Singh",
};
const cmPersona = {
  id: "cm1",
  kind: "case_manager",
  displayName: "Casey Liu",
};

export const Anonymous: Story = {
  render: () => (
    <div style={{ height: 480, border: "1px dashed var(--ui-hairline)" }}>
      <PersonaGate
        persona={null}
        requires="administrator"
        title="Staff"
        surfaceDescription="District admin surface — add staff to the IEP roster."
      >
        {() => <div>(authed body — not rendered)</div>}
      </PersonaGate>
    </div>
  ),
};

export const WrongPersona: Story = {
  render: () => (
    <div style={{ height: 480, border: "1px dashed var(--ui-hairline)" }}>
      <PersonaGate
        persona={cmPersona}
        requires="administrator"
        title="Staff"
        surfaceDescription="District admin surface — add staff to the IEP roster."
      >
        {() => <div>(authed body — not rendered)</div>}
      </PersonaGate>
    </div>
  ),
};

export const AllowedRendersChildren: Story = {
  render: () => (
    <div style={{ height: 200, padding: 24 }}>
      <PersonaGate
        persona={adminPersona}
        requires="administrator"
        title="Staff"
      >
        {(persona) => (
          <div>
            Welcome, <strong>{persona.displayName}</strong>. (This is the
            authed body the consumer renders.)
          </div>
        )}
      </PersonaGate>
    </div>
  ),
};
