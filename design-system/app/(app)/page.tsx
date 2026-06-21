import Link from "next/link";
import { ArrowRight, Building2, FilePen, LayoutTemplate } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";

const ported = [
  {
    href: "/admin/caseloads",
    label: "District · Caseloads",
    note: "Full-width data-dense surface — staff load against cap.",
    icon: Building2,
  },
  {
    href: "/composer/goal",
    label: "Plan composer · Goal",
    note: "Constrained form surface — measured for focused writing.",
    icon: FilePen,
  },
  {
    href: "/gallery",
    label: "Element gallery",
    note: "Every primitive in every variant — the system documents itself.",
    icon: LayoutTemplate,
  },
];

export default function HomePage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Workspace"
        title="Good morning, Aisha."
        description="A reading-width surface — comfortable measure, single column. The foundation below is a clean-room design system; these are the first surfaces folded in from the reference garden."
      />
      <PageBody className="space-y-3">
        {ported.map((p) => (
          <Card key={p.href} className="p-0">
            <Link
              href={p.href}
              className="flex items-center gap-3 rounded-xl px-4 py-3 transition-colors hover:bg-muted"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                <p.icon className="size-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-body font-medium text-foreground">
                  {p.label}
                </div>
                <div className="text-label text-muted-foreground">{p.note}</div>
              </div>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </Card>
        ))}
      </PageBody>
    </Page>
  );
}
