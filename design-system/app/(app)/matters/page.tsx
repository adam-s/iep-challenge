import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { PersonName } from "@/components/ui/person-name";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Row } from "@/components/ui/row";
import { SectionLabel } from "@/components/ui/section";
import {
  caseManager,
  matters,
  STATUS_LABEL,
  STATUS_TONE,
} from "@/lib/sample/matters";

// Matters — the case list. Each matter is a student's case; the row links into
// the workspace at /matters/<id>. Compact, hairline-separated Rows in the same
// register as the people directory: avatar + name/grade, a calm status chip, the
// next statutory deadline, and a chevron affordance. Server Component (no state).
export default function MattersPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Caseload"
        title="Matters"
        description="Every student's case in one place — open one to work its files, workflows, and history in the workspace."
      />
      <PageBody>
        <SectionLabel>
          {matters.length} open {matters.length === 1 ? "matter" : "matters"}
        </SectionLabel>
        <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
          {matters.map((m) => {
            const cm = caseManager(m);
            return (
              <Row key={m.id} asChild className="last:border-b-0">
                <Link href={`/matters/${m.id}`}>
                  <InitialsAvatar initials={m.studentInitials} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-body font-medium text-foreground">
                        {m.student}
                      </span>
                      <Badge variant="outline" tone={STATUS_TONE[m.status]}>
                        {STATUS_LABEL[m.status]}
                      </Badge>
                    </div>
                    <div className="mt-0.5 truncate text-label text-muted-foreground">
                      {m.grade} · {m.school}
                      {cm ? <> · <PersonName tone="secondary">{cm.name}</PersonName></> : ""}
                    </div>
                  </div>
                  <DeadlinePill
                    className="hidden sm:inline-flex"
                    label={m.deadline.label}
                    due={m.deadline.due}
                    tone={m.deadline.tone}
                  />
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    strokeWidth={1.75}
                  />
                </Link>
              </Row>
            );
          })}
        </div>
      </PageBody>
    </Page>
  );
}
