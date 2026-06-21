import { FileText, Mail, Video, type LucideIcon } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PersonName } from "@/components/ui/person-name";
import { SectionHeader } from "@/components/ui/section";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TASK_STATUS, editorialGroups, people, type EditorialRow } from "@/lib/sample/views";

// Editorial view — a content calendar as a grouped table (To do / Research). Each
// group is a SectionHeader over its own Table. Channel is iconified; status is a
// Badge tone; the publish date renders through DeadlinePill. Server Component.
const CHANNEL_ICON: Record<EditorialRow["channel"], LucideIcon> = {
  Blog: FileText,
  Email: Mail,
  Video: Video,
};

export default function EditorialView() {
  return (
    <Page>
      <PageHeader
        eyebrow="Views · Editorial"
        title="Content calendar"
        description="What's being written, by stage — owner, channel, status, and the dates that matter."
      />
      <PageBody>
        {editorialGroups.map((group) => (
          <section key={group.stage} className="space-y-3">
            <SectionHeader title={group.stage} count={group.rows.length} />
            <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-4">Title</TableHead>
                    <TableHead>Channel</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead className="px-4">Publish</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {group.rows.map((row) => {
                    const Channel = CHANNEL_ICON[row.channel];
                    const owner = people[row.ownerId];
                    const status = TASK_STATUS[row.status];
                    return (
                      <TableRow key={row.title}>
                        <TableCell className="px-4 font-medium text-foreground">{row.title}</TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <Channel className="size-3.5" strokeWidth={1.75} /> {row.channel}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1.5">
                            <InitialsAvatar initials={owner.initials} size="xs" muted />
                            <PersonName tone="secondary" className="text-label">{owner.name}</PersonName>
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" tone={status.tone}>{status.label}</Badge>
                        </TableCell>
                        <TableCell>
                          <DeadlinePill variant="inline" due={row.due} />
                        </TableCell>
                        <TableCell className="px-4 text-muted-foreground">{row.publish}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </section>
        ))}
      </PageBody>
    </Page>
  );
}
