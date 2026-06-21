import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PersonName } from "@/components/ui/person-name";
import { Row } from "@/components/ui/row";
import { SectionLabel } from "@/components/ui/section";
import { Timestamp } from "@/components/ui/timestamp";
import { TASK_STATUS, people, updates, type Update } from "@/lib/sample/views";

// By assignee — weekly updates grouped by the person who owns them. Each group is
// an identity header (avatar + name) over a run of update rows (status chip +
// headline + detail + timestamp). Server Component.
export default function AssigneeView() {
  const ownerIds = [...new Set(updates.map((u) => u.ownerId))];
  return (
    <Page>
      <PageHeader
        eyebrow="Views · By assignee"
        title="Weekly updates"
        description="What each person moved this week, grouped by owner."
      />
      <PageBody>
        {ownerIds.map((ownerId) => {
          const owner = people[ownerId];
          const rows = updates.filter((u) => u.ownerId === ownerId);
          return (
            <section key={ownerId} className="space-y-3">
              <div className="flex items-center gap-2">
                <InitialsAvatar initials={owner.initials} size="sm" muted />
                <PersonName>{owner.name}</PersonName>
                <SectionLabel className="ml-1">{rows.length}</SectionLabel>
              </div>
              <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
                {rows.map((u) => (
                  <UpdateRow key={u.id} update={u} />
                ))}
              </div>
            </section>
          );
        })}
      </PageBody>
    </Page>
  );
}

function UpdateRow({ update: u }: { update: Update }) {
  const status = TASK_STATUS[u.status];
  return (
    <Row interactive={false} className="items-start last:border-b-0">
      <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${status.dot}`} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-body font-medium text-foreground">{u.title}</span>
          <Badge variant="outline" tone={status.tone}>{status.label}</Badge>
        </div>
        <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">{u.detail}</p>
      </div>
      <Timestamp className="ml-auto">{u.when}</Timestamp>
    </Row>
  );
}
