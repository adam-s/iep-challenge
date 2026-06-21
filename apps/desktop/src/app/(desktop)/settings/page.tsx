import { PageHeader } from "@/components/shell/page-header";

export default function SettingsPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Where the local database lives, plus app-level preferences. Nothing to configure yet."
      />
      <div className="mx-auto max-w-3xl px-5 py-6 md:px-8">
        <div
          className="rounded-lg border bg-white px-5 py-4 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
          }}
        >
          Records are stored in a local SQLite file. There is nothing to sync
          and nothing to sign in to.
        </div>
      </div>
    </div>
  );
}
