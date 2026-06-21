import * as React from "react";
import { cn } from "../../lib/cn";

// PrintArticle — the canvas for signature-bearing legal artifacts
// (IEP packet, PWN). Letter-paper width on screen, full-bleed on print.
// Apps compose Section / SignatureBlock around the body content;
// keeping the page-shape primitive here means callers never reach for
// max-w-[8.5in] or print:px-0 at the call site.

export interface PrintArticleProps
  extends React.HTMLAttributes<HTMLElement> {}

export const PrintArticle = React.forwardRef<
  HTMLElement,
  PrintArticleProps
>(({ className, children, ...props }, ref) => (
  <article
    ref={ref}
    className={cn(
      "mx-auto w-full max-w-[8.5in] space-y-6 bg-bg-surface px-6 py-8 text-fg-default shadow-elev-1",
      "print:max-w-none print:px-0 print:py-0 print:shadow-none",
      className,
    )}
    {...props}
  >
    {children}
  </article>
));
PrintArticle.displayName = "PrintArticle";

export interface PrintHeaderProps {
  studentName: string;
  dob: Date | string | null;
  grade: string | null;
  documentLabel: string;
  documentDate: Date | string | null;
}

export function PrintHeader({
  studentName,
  dob,
  grade,
  documentLabel,
  documentDate,
}: PrintHeaderProps) {
  return (
    <div
      data-print-header
      className="grid grid-cols-3 gap-4 border-b border-border-hairline pb-4 text-label text-fg-default"
    >
      <div>
        <p className="font-medium uppercase tracking-wide text-fg-subtle">
          Student
        </p>
        <p>{studentName}</p>
      </div>
      <div>
        <p className="font-medium uppercase tracking-wide text-fg-subtle">
          DOB · Grade
        </p>
        <p>
          {formatDate(dob, "short")} · {grade ?? "—"}
        </p>
      </div>
      <div className="text-right">
        <p className="font-medium uppercase tracking-wide text-fg-subtle">
          {documentLabel}
        </p>
        <p>{formatDate(documentDate, "short")}</p>
      </div>
    </div>
  );
}

export interface PrintSectionProps {
  heading: string;
  children?: React.ReactNode;
  className?: string;
}

export function PrintSection({
  heading,
  children,
  className,
}: PrintSectionProps) {
  return (
    <section
      className={cn("break-inside-avoid space-y-2", className)}
    >
      <h2 className="text-label font-medium uppercase tracking-wide text-fg-subtle">
        {heading}
      </h2>
      {children}
    </section>
  );
}

export interface SignatureBlockProps {
  lines: string[];
}

export function SignatureBlock({ lines }: SignatureBlockProps) {
  return (
    <section className="break-inside-avoid pt-4">
      <h2 className="text-label font-medium uppercase tracking-wide text-fg-subtle">
        Signatures
      </h2>
      <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-6 text-label text-fg-default">
        {lines.map((label) => (
          <div key={label}>
            <div
              className="border-b border-border-default pb-6"
              aria-hidden
            />
            <p className="mt-1 uppercase tracking-wide text-fg-subtle">
              {label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function formatDate(
  d: Date | string | null,
  variant: "short" | "long" = "long",
): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(
    "en-US",
    variant === "short"
      ? { month: "short", day: "numeric", year: "numeric" }
      : { month: "long", day: "numeric", year: "numeric" },
  );
}
