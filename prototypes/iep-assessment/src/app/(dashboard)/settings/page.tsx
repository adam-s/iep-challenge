// /settings — placeholder. v1 ships a thin tenant-metadata editor in a
// later milestone; the full state→district→school→teacher cascade is
// deferred per we-are-going-to-cheerful-island.md Stage 4+.

export default function SettingsPage() {
  return (
    <main className="flex flex-1 flex-col gap-3 p-8">
      <h2 className="text-xl font-semibold">Settings</h2>
      <p className="text-sm text-muted-foreground max-w-2xl">
        Tenant configuration lands here. The full configuration cascade
        (state → district → school → teacher) is deferred — see the
        cheerful-island plan for the migration path.
      </p>
    </main>
  );
}
