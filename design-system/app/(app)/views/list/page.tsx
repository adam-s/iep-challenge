import { Page, PageBody, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/section";
import { Plus } from "lucide-react";
import { STATUS_ORDER, TASK_STATUS, tasksByStatus } from "@/lib/sample/views";
import { TaskRow } from "../_components/task-row";

// List view — tasks grouped by status, the canonical grouped list. Each group is
// a SectionHeader + a bordered run of TaskRows (the shared list-row). Server
// Component; grouping is by the status the row already carries, so the row drops
// its status chip here.
export default function ListView() {
  return (
    <Page>
      <PageHeader
        eyebrow="Views · List"
        title="Marketing tasks"
        description="The work, grouped by status. The same dataset powers the board, table, and assignee views."
        actions={
          <Button size="sm">
            <Plus /> New task
          </Button>
        }
      />
      <PageBody>
        {STATUS_ORDER.map((status) => {
          const items = tasksByStatus(status);
          if (!items.length) return null;
          return (
            <section key={status} className="space-y-3">
              <SectionHeader title={TASK_STATUS[status].label} count={items.length} />
              <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
                {items.map((t) => (
                  <TaskRow key={t.id} task={t} />
                ))}
              </div>
            </section>
          );
        })}
      </PageBody>
    </Page>
  );
}
