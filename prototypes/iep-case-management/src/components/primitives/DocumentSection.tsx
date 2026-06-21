import { cn } from "@/lib/utils";

export function DocumentSection({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section data-document-section className={cn("break-inside-avoid space-y-2", className)}>
      <h2 className="border-b border-neutral-300 pb-1 text-lg font-semibold text-black">
        {title}
      </h2>
      <div className="space-y-2 text-sm leading-6 text-black">{children}</div>
    </section>
  );
}

export function DocumentField({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div data-document-field className="grid gap-1 sm:grid-cols-[12rem_minmax(0,1fr)]">
      <dt className="font-semibold text-black">{label}</dt>
      <dd className="text-black">{value}</dd>
    </div>
  );
}

export function DocumentList({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc space-y-1 pl-5 text-black">{children}</ul>;
}

export function DocumentCitation({ children }: { children: React.ReactNode }) {
  return <p className="text-xs leading-5 text-neutral-700">{children}</p>;
}
