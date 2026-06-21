import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { TaskTable } from "./task-table";

// Master / detail drawer — a table where a row opens a right-side Sheet drawer
// instead of navigating away. The list stays in view; the work opens next to
// it. The whole table + drawer is interactive, so it lives in a "use client"
// child; this server page renders only the framing.
export default function MasterDetailDrawerPage() {
  return (
    <Page>
      <Link
        href="/compositions"
        className="mt-6 inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" strokeWidth={1.75} />
        Compositions
      </Link>
      <PageHeader
        eyebrow="Composition · Master / detail drawer"
        title="A row opens a drawer, not a page."
        description="Keep the worklist in view and open one task beside it. Triage stays fast because you never lose the table."
      />
      <PageBody>
        <TaskTable />
      </PageBody>
    </Page>
  );
}
