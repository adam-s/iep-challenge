import { Page, PageBody } from "@/components/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SectionLabel } from "@/components/ui/section";
import { STATUS_ORDER, tasks } from "@/lib/sample/views";
import { TaskRow } from "../_components/task-row";

// Status list — the same tasks as one flat, status-forward run (the "ungrouped"
// lens of the List view). Every row carries its status chip since there's no group
// header to imply it. The List / Status toggle is the SegmentedControl idiom (the
// same content, re-lensed). Server Component.
const rank = (s: (typeof tasks)[number]["status"]) => STATUS_ORDER.indexOf(s);

export default function StatusListView() {
  const sorted = [...tasks].sort((a, b) => rank(a.status) - rank(b.status));
  return (
    <Page>
      <PageBody className="py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionLabel>{sorted.length} tasks</SectionLabel>
          <SegmentedControl
            aria-label="List grouping"
            activeId="flat"
            segments={[
              { id: "grouped", label: "Grouped", href: "/views/list" },
              { id: "flat", label: "Status", href: "/views/list-status" },
            ]}
          />
        </div>
        <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
          {sorted.map((t) => (
            <TaskRow key={t.id} task={t} showStatus />
          ))}
        </div>
      </PageBody>
    </Page>
  );
}
