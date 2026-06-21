import { PageHeader } from "@/components/shell/page-header";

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
    <div>
      <PageHeader
        eyebrow="Settings"
        title="Workspace"
        description="Account-level controls. Most of these live in the corridor, not the front door — defaults are picked sensibly."
      />
      <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-10">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-[200px_1fr]">
          <nav className="space-y-px">
            {tabs.map((t, i) => {
              const active = i === 0;
              return (
                <button
                  key={t}
                  className="block w-full rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-[#f4f4f7]"
                  style={{
                    background: active ? "#f4f4f7" : "transparent",
                    color: "var(--shell-ink)",
                    fontWeight: active ? 500 : 400,
                  }}
                >
                  {t}
                </button>
              );
            })}
          </nav>
          <div>
            <SettingsGroup
              title="Identity"
              description="How the app introduces you to families."
            >
              <FieldRow label="Display name" value="Adam Rosen" />
              <FieldRow label="Email" value="adam.r@district.k12" />
              <FieldRow label="Role" value="Case manager" />
              <FieldRow label="School" value="Lincoln Elementary" />
            </SettingsGroup>
            <SettingsGroup
              title="Preferences"
              description="Language, time format, weekly digest."
            >
              <FieldRow label="Language" value="English (US)" />
              <FieldRow label="Time format" value="12-hour" />
              <ToggleRow
                label="Weekly digest"
                description="A Friday-morning email summary of the week's caseload."
                checked
              />
              <ToggleRow
                label="Sound on new messages"
                description="Plays a soft chime when a thread you're following updates."
              />
            </SettingsGroup>
            <SettingsGroup title="Danger zone" description="Quiet here. We don't show what we can't undo without ceremony.">
              <button
                className="rounded-md border px-3 py-1.5 text-sm"
                style={{ borderColor: "#e6c4be", color: "#a4423a", background: "#fdf6f4" }}
              >
                Export everything
              </button>
            </SettingsGroup>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingsGroup({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-10">
      <header className="mb-4">
        <h2 className="text-base font-medium tracking-tight" style={{ color: "var(--shell-ink)" }}>
          {title}
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          {description}
        </p>
      </header>
      <div
        className="overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {children}
      </div>
    </section>
  );
}

function FieldRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="grid grid-cols-[180px_1fr_auto] items-center gap-4 px-5 py-3 text-sm"
      style={{ borderBottom: "1px solid var(--shell-hairline)" }}
    >
      <span style={{ color: "var(--shell-muted)" }}>{label}</span>
      <span style={{ color: "var(--shell-ink)" }}>{value}</span>
      <button className="text-xs font-medium" style={{ color: "var(--shell-accent)" }}>
        Edit
      </button>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
}: {
  label: string;
  description: string;
  checked?: boolean;
}) {
  return (
    <div
      className="flex items-start justify-between gap-4 px-5 py-3"
      style={{ borderBottom: "1px solid var(--shell-hairline)" }}
    >
      <div>
        <div className="text-sm" style={{ color: "var(--shell-ink)" }}>
          {label}
        </div>
        <div className="text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          {description}
        </div>
      </div>
      <span
        className="inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5"
        style={{ background: checked ? "var(--shell-accent)" : "#e7e7ec" }}
      >
        <span
          className="block h-4 w-4 rounded-full bg-white shadow-sm"
          style={{ transform: checked ? "translateX(16px)" : "translateX(0)" }}
        />
      </span>
    </div>
  );
}
