import { cn } from "@/lib/utils";
import { StatusPill, type StatusPillTone } from "./StatusPill";

export interface ChecklistEditorRow {
  id: string;
  label: string;
  description?: string;
  statusLabel?: string;
  statusTone?: StatusPillTone;
  control?: React.ReactNode;
  rationale?: React.ReactNode;
  evidence?: React.ReactNode;
}

export interface ChecklistEditorProps {
  title?: string;
  description?: string;
  rows: ChecklistEditorRow[];
  emptyLabel?: string;
  className?: string;
}

export function ChecklistEditor({
  title,
  description,
  rows,
  emptyLabel = "No checklist items.",
  className,
}: ChecklistEditorProps) {
  return (
    <section
      data-checklist-editor
      className={cn(
        "rounded-lg border border-border-hairline bg-bg-surface",
        className,
      )}
    >
      {title || description ? (
        <header className="border-b border-border-hairline px-4 py-3">
          {title ? (
            <h2 className="text-title font-heading text-fg-default">{title}</h2>
          ) : null}
          {description ? (
            <p className="mt-1 text-label text-fg-muted">{description}</p>
          ) : null}
        </header>
      ) : null}
      {rows.length === 0 ? (
        <p className="px-4 py-3 text-label text-fg-muted">{emptyLabel}</p>
      ) : (
        <ul className="divide-y divide-border-hairline">
          {rows.map((row) => (
            <li key={row.id} className="grid gap-3 px-4 py-3 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-body font-medium text-fg-default">{row.label}</p>
                  {row.statusLabel ? (
                    <StatusPill tone={row.statusTone ?? "neutral"}>
                      {row.statusLabel}
                    </StatusPill>
                  ) : null}
                </div>
                {row.description ? (
                  <p className="text-label text-fg-muted">{row.description}</p>
                ) : null}
                {row.rationale ? <div className="pt-1">{row.rationale}</div> : null}
                {row.evidence ? (
                  <div className="pt-1 text-label text-fg-subtle">{row.evidence}</div>
                ) : null}
              </div>
              {row.control ? <div className="md:justify-self-end">{row.control}</div> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
