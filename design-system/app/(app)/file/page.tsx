import Link from "next/link";
import {
  Calendar,
  CalendarCheck,
  ClipboardCheck,
  Download,
  FileCheck,
  FilePenLine,
  Mail,
  ScrollText,
  SquareArrowOutUpRight,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Columns } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Num } from "@/components/ui/num";
import { Button } from "@/components/ui/button";
import { Timestamp } from "@/components/ui/timestamp";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  countCategory,
  docsByYear,
  docsForCategory,
  fileCategories,
  getPerson,
  type CumulativeDoc,
  type FileCategoryKey,
} from "@/lib/sample/records";
import { Heading } from "@/components/ui/heading";

const KIND_ICON: Record<CumulativeDoc["category"], typeof Calendar> = {
  plans: FilePenLine,
  evaluations: ClipboardCheck,
  notices: Mail,
  signatures: FileCheck,
  meetings: CalendarCheck,
};

// Category → the shared Badge tone. One badge style across the app (the Badge
// primitive), not a bespoke uppercase pill.
const LABEL_TONE: Record<CumulativeDoc["category"], "info" | "ok" | "none"> = {
  plans: "info",
  evaluations: "none",
  notices: "info",
  signatures: "ok",
  meetings: "none",
};

export default async function CumulativeFilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const active: FileCategoryKey =
    (fileCategories.find((c) => c.key === sp.cat)?.key as FileCategoryKey) ?? "all";
  const student = getPerson("alex-rivera");
  const docs = docsForCategory(active);
  const grouped = docsByYear(docs);

  return (
    <Page>
      <PageHeader
        eyebrow={`${student.name} · Cumulative file`}
        title="Every page of the plan, in time."
        description="Plans, evaluations, signatures, notices, and meetings. Scroll back to see what the plan looked like on any past day."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm">
              <Download /> Download archive
            </Button>
            <Button size="sm">
              <ScrollText /> Open the plan as it is today
            </Button>
          </div>
        }
      />
      <PageBody>
        <Columns preset="rail-main" className="[--nav-w:14rem]">
          {/* Category nav */}
          <nav className="space-y-0.5">
            {fileCategories.map((c) => {
              const isActive = c.key === active;
              const count = countCategory(c.key);
              return (
                <Link
                  key={c.key}
                  href={c.key === "all" ? "/file" : `/file?cat=${c.key}`}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-md px-3 py-2 text-body transition-colors hover:bg-muted",
                    isActive ? "bg-muted font-medium text-foreground" : "text-muted-foreground",
                  )}
                >
                  <span>{c.label}</span>
                  <Num
                    className={cn(
                      "rounded px-1.5 text-micro",
                      isActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {count}
                  </Num>
                </Link>
              );
            })}
          </nav>

          {/* Document timeline grouped by year */}
          <div className="min-w-0 space-y-8">
            {grouped.map(({ year, docs: yearDocs }) => (
              <section key={year}>
                <div className="mb-4 flex items-baseline gap-3">
                  <span className="font-mono text-title font-semibold text-foreground">{year}</span>
                  <span className="text-label text-muted-foreground">
                    {yearDocs.length} {yearDocs.length === 1 ? "event" : "events"}
                  </span>
                  <span aria-hidden className="h-px flex-1 self-center bg-border" />
                </div>
                <ol className="relative ml-1 border-l border-border">
                  {yearDocs.map((d) => (
                    <li key={d.id} className="relative ml-6 pb-4 last:pb-0">
                      <span
                        aria-hidden
                        className="absolute -left-[2.05rem] top-1 flex size-6 items-center justify-center rounded-full bg-muted text-muted-foreground ring-2 ring-background"
                      >
                        {(() => {
                          const Icon = KIND_ICON[d.category];
                          return <Icon className="size-3" strokeWidth={2} />;
                        })()}
                      </span>
                      <DocCard doc={d} />
                    </li>
                  ))}
                </ol>
              </section>
            ))}

            <Card size="sm" className="flex-row flex-wrap items-center justify-between gap-3 p-4 text-label text-muted-foreground">
              <span>
                Showing {docs.length} {docs.length === 1 ? "event" : "events"}. Older records live in the
                district archive.
              </span>
              <Link href="#" className="font-medium text-primary hover:underline">
                Open the archive →
              </Link>
            </Card>
          </div>
        </Columns>
      </PageBody>
    </Page>
  );
}

function DocCard({ doc }: { doc: CumulativeDoc }) {
  return (
    <Card size="sm" className="gap-1.5 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <Timestamp>{doc.date}</Timestamp>
          <Badge variant="outline" tone={LABEL_TONE[doc.category]} className="font-normal">
            {doc.label}
          </Badge>
          <span className="font-mono text-micro text-muted-foreground">by {doc.by}</span>
        </div>
        {doc.documentLabel ? (
          <Link
            href="#"
            className="inline-flex items-center gap-1 text-label font-medium text-primary hover:underline"
          >
            {doc.documentLabel}
            <SquareArrowOutUpRight className="size-3" strokeWidth={2} />
          </Link>
        ) : null}
      </div>
      <Heading variant="card" className="leading-snug">{doc.title}</Heading>
      {doc.detail ? (
        <p className="max-w-prose text-label leading-relaxed text-muted-foreground">{doc.detail}</p>
      ) : null}
      {doc.signed ? (
        <div className="inline-flex items-center gap-1 text-label text-status-ok-fg">
          <FileCheck className="size-3.5" strokeWidth={1.75} />
          Signed on file
        </div>
      ) : null}
    </Card>
  );
}
