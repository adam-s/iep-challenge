/**
 * StudentSettingsPane — settings in @keystone/ui (shadcn + Kibo): a rail-main
 * layout — a left section nav over the section content. "Collaborators" (the
 * matter team) is the first real section; the rest are placeholders for now.
 */
import { useState } from "react";
import { Button, Grid, GridColumn, Section, Text } from "@keystone/ui";
import { Collaborators } from "./Collaborators.js";

const SECTIONS = ["Collaborators", "Profile", "Notifications", "Integrations", "Appearance", "API keys", "Billing"] as const;
type SettingsSection = (typeof SECTIONS)[number];

export function StudentSettingsPane({ matterId }: { readonly matterId: string }) {
  const [section, setSection] = useState<SettingsSection>("Collaborators");
  return (
    <div className="grid gap-6">
      <Grid gap="lg">
        <GridColumn span={{ base: 12, md: 3 }}>
          <nav className="grid gap-1">
            {SECTIONS.map((s) => (
              <Button
                key={s}
                size="sm"
                variant={s === section ? "secondary" : "ghost"}
                onClick={() => setSection(s)}
                className="justify-start hover:bg-muted hover:text-foreground"
              >
                {s}
              </Button>
            ))}
          </nav>
        </GridColumn>
        <GridColumn span={{ base: 12, md: 9 }}>
          {section === "Collaborators" ? (
            <Collaborators matterId={matterId} />
          ) : (
            <Section label={section}>
              <Text tone="muted">Coming soon.</Text>
            </Section>
          )}
        </GridColumn>
      </Grid>
    </div>
  );
}
