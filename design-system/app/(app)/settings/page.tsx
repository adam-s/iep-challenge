import type { ReactNode } from "react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Heading } from "@/components/ui/heading";
import { Columns } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const tabs = [
  "Profile",
  "Notifications",
  "Integrations",
  "Appearance",
  "API keys",
  "Billing",
];

export default function SettingsPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Settings"
        title="Workspace"
        description="Account-level controls. Most of these live in the corridor, not the front door — defaults are picked sensibly."
      />
      <PageBody>
        <Columns preset="rail-main">
          <nav className="space-y-0.5">
            {tabs.map((t, i) => (
              <button
                key={t}
                className={
                  "block w-full rounded-md px-3 py-2 text-left text-body transition-colors hover:bg-muted " +
                  (i === 0
                    ? "bg-muted font-medium text-foreground"
                    : "text-muted-foreground")
                }
              >
                {t}
              </button>
            ))}
          </nav>

          <div className="space-y-8">
            <SettingsGroup title="Identity" description="How the app introduces you to families.">
              <FieldRow label="Display name" value="Adam Rosen" />
              <FieldRow label="Email" value="adam.r@district.k12" />
              <FieldRow label="Role" value="Case manager" />
              <FieldRow label="School" value="Lincoln Elementary" last />
            </SettingsGroup>

            <SettingsGroup title="Preferences" description="Language, time format, weekly digest.">
              <FieldRow label="Language" value="English (US)" />
              <FieldRow label="Time format" value="12-hour" />
              <ToggleRow
                label="Weekly digest"
                description="A Friday-morning email summary of the week's caseload."
                defaultChecked
              />
              <ToggleRow
                label="Sound on new messages"
                description="Plays a soft chime when a thread you're following updates."
                last
              />
            </SettingsGroup>

            <SettingsGroup title="Danger zone" description="Quiet here. We don't show what we can't undo without ceremony.">
              <div className="px-4 py-4">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg"
                >
                  Export everything
                </Button>
              </div>
            </SettingsGroup>
          </div>
        </Columns>
      </PageBody>
    </Page>
  );
}

function SettingsGroup({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section>
      <header className="mb-4">
        <Heading variant="section">
          {title}
        </Heading>
        <p className="text-body leading-relaxed text-muted-foreground">
          {description}
        </p>
      </header>
      <Card className="gap-0 overflow-hidden p-0">{children}</Card>
    </section>
  );
}

function FieldRow({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <div
      className={
        // Stacks on mobile (label over a full-width value + trailing Edit) so a
        // long value like an email never clips; the 3-col grid engages at sm+.
        "grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 px-4 py-3 text-body sm:grid-cols-[180px_1fr_auto] " +
        (last ? "" : "border-b border-border")
      }
    >
      <span className="text-muted-foreground sm:col-auto">{label}</span>
      <button className="row-start-1 col-start-2 text-label font-medium text-primary sm:order-last sm:col-start-3">
        Edit
      </button>
      <span className="col-span-2 min-w-0 break-words text-foreground sm:col-span-1 sm:col-start-2">
        {value}
      </span>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  defaultChecked,
  last,
}: {
  label: string;
  description: string;
  defaultChecked?: boolean;
  last?: boolean;
}) {
  const id = `toggle-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`;
  return (
    <div
      className={
        "flex items-start justify-between gap-4 px-4 py-3 " +
        (last ? "" : "border-b border-border")
      }
    >
      <div>
        <Label htmlFor={id} className="block text-body font-normal text-foreground">
          {label}
        </Label>
        <div className="text-label leading-relaxed text-muted-foreground">
          {description}
        </div>
      </div>
      <Switch
        id={id}
        defaultChecked={defaultChecked}
        aria-label={label}
        className="mt-0.5"
      />
    </div>
  );
}
