import { cn } from "@/lib/utils";

export type WorkflowFormStatus = "idle" | "pending" | "success" | "error";

export interface WorkflowFormProps {
  title?: string;
  description?: string;
  children: React.ReactNode;
  error?: string | null;
  success?: string | null;
  status?: WorkflowFormStatus;
  actions?: React.ReactNode;
  className?: string;
}

export function WorkflowForm({
  title,
  description,
  children,
  error,
  success,
  status = "idle",
  actions,
  className,
}: WorkflowFormProps) {
  return (
    <section
      data-workflow-form
      data-status={status}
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
      <div className="space-y-4 px-4 py-4">{children}</div>
      {error || success || actions ? (
        <footer className="flex flex-col gap-3 border-t border-border-hairline px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-h-5">
            {error ? <WorkflowError>{error}</WorkflowError> : null}
            {success ? <WorkflowSuccess>{success}</WorkflowSuccess> : null}
          </div>
          {actions ? <WorkflowActions>{actions}</WorkflowActions> : null}
        </footer>
      ) : null}
    </section>
  );
}

export function WorkflowFieldGroup({
  title,
  description,
  children,
  className,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <fieldset className={cn("space-y-3", className)}>
      {title || description ? (
        <legend className="space-y-1">
          {title ? (
            <span className="block text-body font-medium text-fg-default">
              {title}
            </span>
          ) : null}
          {description ? (
            <span className="block text-label text-fg-muted">{description}</span>
          ) : null}
        </legend>
      ) : null}
      {children}
    </fieldset>
  );
}

export function WorkflowField({
  label,
  description,
  error,
  children,
  className,
}: {
  label: string;
  description?: string;
  error?: string | null;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="block text-label font-medium text-fg-default">{label}</span>
      {description ? (
        <span className="block text-label text-fg-muted">{description}</span>
      ) : null}
      {children}
      {error ? <WorkflowError>{error}</WorkflowError> : null}
    </label>
  );
}

export function WorkflowActions({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-end gap-2", className)}>
      {children}
    </div>
  );
}

export function WorkflowError({ children }: { children: React.ReactNode }) {
  return <p className="text-label font-medium text-status-overdue-fg">{children}</p>;
}

export function WorkflowSuccess({ children }: { children: React.ReactNode }) {
  return <p className="text-label font-medium text-status-ok-fg">{children}</p>;
}
