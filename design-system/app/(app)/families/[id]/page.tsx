import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock,
  Languages,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
} from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { PersonName } from "@/components/ui/person-name";
import { Timestamp } from "@/components/ui/timestamp";
import { Callout } from "@/components/ui/callout";
import { Card } from "@/components/ui/card";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Timeline } from "@/components/ui/timeline";
import { cn } from "@/lib/utils";
import {
  getFamilyRecord,
  type ConsentStatus,
  type FamilyContact,
} from "@/lib/sample/records";
import { RecordHeader } from "@/components/ui/record-header";
import { SectionLabel } from "@/components/ui/section";

const CONTACT_ICON = {
  Email: Mail,
  Phone: Phone,
  Text: MessageCircle,
} as const;

const CONSENT_META: Record<
  ConsentStatus,
  { label: string; chip: string; Icon: typeof Check }
> = {
  signed: {
    label: "On file",
    chip: "border-status-ok-border bg-status-ok-surface text-status-ok-fg",
    Icon: Check,
  },
  pending: {
    label: "Pending signature",
    chip: "border-status-warning-border bg-status-warning-surface text-status-warning-fg",
    Icon: Clock,
  },
  expired: {
    label: "Expired",
    chip: "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg",
    Icon: X,
  },
};

export default async function FamilyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const family = getFamilyRecord(id);
  const studentNames = family.linkedStudents.map((s) => s.name.split(" ")[0]);

  return (
    <Page>
      <RecordHeader
        className="border-b border-border"
        avatar={<InitialsAvatar name={family.displayName} size="lg" />}
        backHref="/people"
        backLabel="← Caseload"
        title={family.displayName}
        meta={
          <span>
            {studentNames.join(", ")} · {family.contacts.length} contact
            {family.contacts.length === 1 ? "" : "s"}
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm">
              <Mail /> Message
            </Button>
            <Button variant="outline" size="sm">
              <ArrowRight /> Request consent
            </Button>
          </div>
        }
      />

      <PageBody>
        <Columns preset="main-rail" className="[--rail-w:20rem]">
          <div className="min-w-0 space-y-8">
            <Section title="Contacts">
              <ul className="space-y-3">
                {family.contacts.map((c) => (
                  <li key={c.name}>
                    <ContactCard contact={c} />
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Consents">
              <Card size="sm" className="gap-0 overflow-hidden p-0">
                {family.consents.map((con, i) => {
                  const meta = CONSENT_META[con.status];
                  return (
                    <div
                      key={con.id}
                      className={cn(
                        "flex items-start justify-between gap-4 px-4 py-3",
                        i < family.consents.length - 1 && "border-b border-border",
                      )}
                    >
                      <div className="min-w-0">
                        <div className="text-body font-medium text-foreground">{con.label}</div>
                        <div className="mt-0.5 text-label leading-relaxed text-muted-foreground">
                          {con.detail}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-label font-medium",
                            meta.chip,
                          )}
                        >
                          <meta.Icon className="size-3" strokeWidth={2.5} />
                          {meta.label}
                        </span>
                        <Timestamp>{con.date}</Timestamp>
                      </div>
                    </div>
                  );
                })}
              </Card>
            </Section>

            <Section title="Message log">
              <Timeline
                entries={family.messages.map((m) => ({
                  id: m.id,
                  title: m.title,
                  detail: m.detail,
                  when: m.when,
                  tone: m.tone,
                }))}
              />
            </Section>
          </div>

          <Rail>
            <Card size="sm" className="gap-3 p-4">
              <SectionLabel>
                Linked students
              </SectionLabel>
              <ul className="space-y-2">
                {family.linkedStudents.map((s) => (
                  <li key={s.personId}>
                    <Link
                      href={`/students/${s.personId}`}
                      className="flex items-center gap-3 rounded-md border border-border px-3 py-2 transition-colors hover:bg-muted"
                    >
                      <InitialsAvatar name={s.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-body"><PersonName>{s.name}</PersonName></div>
                        <div className="truncate text-label text-muted-foreground">{s.context}</div>
                      </div>
                      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>

            <Callout tone="neutral" icon={ShieldCheck}>
              You can see this family because you are the case manager for{" "}
              <span className="font-medium">{studentNames.join(" and ")}</span>.
            </Callout>
          </Rail>
        </Columns>
      </PageBody>
    </Page>
  );
}

function ContactCard({ contact }: { contact: FamilyContact }) {
  const ContactIcon = CONTACT_ICON[contact.preferredContact];
  return (
    <Card size="sm" className="gap-3 p-4">
      <div className="flex items-start gap-3">
        <InitialsAvatar initials={contact.initials} name={contact.name} size="md" muted />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-body"><PersonName>{contact.name}</PersonName></span>
            <div className="flex items-center gap-3 text-label text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <ContactIcon className="size-3.5" strokeWidth={1.75} />
                {contact.preferredContact}
              </span>
              <span className="inline-flex items-center gap-1">
                <Languages className="size-3.5" strokeWidth={1.75} />
                {contact.language}
              </span>
            </div>
          </div>
          <div className="mt-0.5 text-label text-muted-foreground">{contact.relationship}</div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
        {contact.email ? (
          <span className="inline-flex items-center gap-1.5">
            <Mail className="size-3.5" strokeWidth={1.75} />
            {contact.email}
          </span>
        ) : null}
        {contact.phone ? (
          <span className="inline-flex items-center gap-1.5">
            <Phone className="size-3.5" strokeWidth={1.75} />
            {contact.phone}
          </span>
        ) : null}
      </div>
      {contact.note ? (
        <p className="text-label leading-relaxed text-muted-foreground">{contact.note}</p>
      ) : null}
    </Card>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <SectionLabel className="mb-3">
        {title}
      </SectionLabel>
      {children}
    </section>
  );
}
