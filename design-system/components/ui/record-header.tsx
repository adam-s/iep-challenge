import type { ReactNode } from "react";
import Link from "next/link";
import { Heading } from "@/components/ui/heading";
import { cn } from "@/lib/utils";

// RecordHeader — the ONE header atop a record page (a student, a matter, a
// family). Every record opened in the app wears the same crown: a large avatar,
// an optional back-link to the list it came from, the record's name as the page
// Heading (with an optional inline status chip), a muted meta line, and a
// right-aligned action column (buttons, and the record's next deadline on top).
// `children` render full-width below the identity row — the team strip, a tab
// bar, anything the record adds. Surfaces had hand-rolled this three different
// ways (one even dropped the back-link and top-aligned the avatar); this is the
// single precedent so they can't drift again.
export function RecordHeader({
  avatar,
  backHref,
  backLabel,
  title,
  status,
  meta,
  actions,
  className,
  children,
}: {
  avatar: ReactNode;
  backHref?: string;
  backLabel?: ReactNode;
  title: ReactNode;
  status?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <header data-slot="record-header" className={cn("py-8", className)}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
        <div className="flex min-w-0 items-start gap-4">
          {avatar}
          <div className="min-w-0">
            {backHref ? (
              <Link
                href={backHref}
                className="text-label text-muted-foreground transition-colors hover:text-foreground"
              >
                {backLabel}
              </Link>
            ) : null}
            <div className={cn("flex flex-wrap items-center gap-2", backHref && "mt-1")}>
              <Heading variant="page">{title}</Heading>
              {status}
            </div>
            {meta ? (
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-muted-foreground">
                {meta}
              </div>
            ) : null}
          </div>
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
            {actions}
          </div>
        ) : null}
      </div>
      {children}
    </header>
  );
}
