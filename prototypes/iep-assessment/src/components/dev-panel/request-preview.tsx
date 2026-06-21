"use client";

export function RequestPreview({ body }: { body: unknown }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="border-b border-border px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        POST /api/interactions — preview
      </header>
      <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-xs leading-relaxed">
        {JSON.stringify(body, null, 2)}
      </pre>
    </section>
  );
}
