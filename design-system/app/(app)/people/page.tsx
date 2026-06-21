import Link from "next/link";
import {
  CalendarPlus,
  FileText,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  SquarePen,
} from "lucide-react";
import { Pane, Panes } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Num } from "@/components/ui/num";
import { Row } from "@/components/ui/row";
import { Button } from "@/components/ui/button";
import { DetailDrawer } from "@/components/ui/detail-drawer";
import { SectionLabel } from "@/components/ui/section";
import { PersonName } from "@/components/ui/person-name";
import { Timestamp } from "@/components/ui/timestamp";
import { ViewTabs } from "@/components/ui/view-tabs";
import { cn } from "@/lib/utils";
import { canPerform, labelFor, type PersonaKind } from "@/lib/personas";
import { getViewerPersona } from "@/lib/viewer";
import {
  getPerson,
  groupedPeople,
  people,
  personRoles,
  personTabs,
  type Person,
  type PersonTab,
} from "@/lib/sample/people";
import { NewPersonButton } from "./new-person-button";
import { Heading } from "@/components/ui/heading";

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const persona = await getViewerPersona();
  const person = getPerson(sp.id);
  const tab: PersonTab =
    personTabs.find((t) => t === sp.tab) ?? "Overview";
  const groups = groupedPeople();
  // An explicit selection (vs. the desktop default of the first person) is what
  // opens the mobile drawer — see DetailDrawer.
  const hasSelection = !!sp.id && people.some((p) => p.id === sp.id);
  const detail = <Detail person={person} tab={tab} persona={persona} />;

  return (
    <>
    <Panes cols="lg:grid-cols-[200px_300px_minmax(0,1fr)]">
      {/* Segments rail */}
      <Pane border className="hidden bg-card px-3 py-4 lg:flex">
        <NewPersonButton className="mb-4 w-full" />
        <SectionLabel className="mb-2 px-2">{labelFor(persona, "directoryEyebrow")}</SectionLabel>
        <ul className="mb-4 flex flex-col gap-px">
          <SegmentItem label="All people" count={countAll()} active />
          <SegmentItem label="Favorites" count={3} />
          <SegmentItem label="Recently viewed" count={5} />
        </ul>
        <SectionLabel className="mb-2 px-2">By role</SectionLabel>
        <ul className="flex flex-col gap-px">
          {personRoles.map((r) => (
            <SegmentItem key={r} label={r} count={countRole(r)} />
          ))}
        </ul>
      </Pane>

      {/* List */}
      <Pane border>
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
          <Search className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
          <input
            type="text"
            placeholder="Find a person"
            className="flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div>
          {groups.map((g) => (
            <section key={g.letter}>
              <SectionLabel className="sticky top-0 z-10 bg-surface-sunk px-4 py-1 backdrop-blur-sm">
                {g.letter}
              </SectionLabel>
              <ul>
                {g.people.map((p) => {
                  const active = p.id === person.id;
                  return (
                    <li key={p.id}>
                      <Row asChild active={active} className="py-2">
                        <Link href={`/people?id=${p.id}`}>
                        <Avatar person={p} className="size-9 text-label" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-body">
                            <PersonName>{p.name}</PersonName>
                          </div>
                          <div className="truncate text-label text-muted-foreground">
                            {p.org}
                          </div>
                        </div>
                        </Link>
                      </Row>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </Pane>

      {/* Detail — inline on lg+, in a sliding drawer below it (see DetailDrawer) */}
      <Pane className="hidden lg:flex">{detail}</Pane>
    </Panes>

    <DetailDrawer open={hasSelection} backHref="/people" title={person.name}>
      {detail}
    </DetailDrawer>
    </>
  );
}

function Detail({
  person,
  tab,
  persona,
}: {
  person: Person;
  tab: PersonTab;
  persona: PersonaKind;
}) {
  return (
    <article>
      <header>
        <div className="flex flex-wrap items-start justify-between gap-4 px-8 pt-6 pb-4">
          <div className="flex items-center gap-4">
            <Avatar person={person} className="size-14 text-title" />
            <div>
              <Heading variant="page">
                {person.name}
              </Heading>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-body text-muted-foreground">
                <Badge variant="secondary" className="font-normal">
                  {person.role}
                </Badge>
                <span>{person.org}</span>
                {person.pronouns ? (
                  <span className="text-label">· {person.pronouns}</span>
                ) : null}
              </div>
            </div>
          </div>
          {/* Affordances gate on the viewer — a parent sees only "Message",
              staff who can schedule/edit see those verbs (see lib/personas). */}
          <div className="flex flex-wrap gap-2">
            {canPerform(persona, "plan.message") ? (
              <Button size="sm">
                <MessageSquare /> Message
              </Button>
            ) : null}
            {canPerform(persona, "meeting.schedule") ? (
              <Button variant="outline" size="sm">
                <CalendarPlus /> Schedule
              </Button>
            ) : null}
            {canPerform(persona, "plan.edit") ? (
              <Button variant="outline" size="sm">
                <SquarePen /> Edit
              </Button>
            ) : null}
          </div>
        </div>

        {/* Tabs — server-rendered selection via ?tab=, keeping the surface SSR-clean. */}
        <ViewTabs
          className="px-8"
          activeId={tab}
          tabs={personTabs.map((t) => ({
            id: t,
            label: t,
            href: `/people?id=${person.id}&tab=${t}`,
          }))}
        />
      </header>

      <div className="px-8 py-6">
        {tab === "Overview" ? <Overview person={person} /> : null}
        {tab === "Contact" ? <Contact person={person} /> : null}
        {tab === "Documents" ? <Documents person={person} /> : null}
        {tab === "Messages" ? <Messages person={person} /> : null}
      </div>
    </article>
  );
}

function Overview({ person }: { person: Person }) {
  return (
    <div className="grid max-w-5xl gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="space-y-8">
        <Section title="About">
          <p className="max-w-prose text-body leading-relaxed text-foreground">
            {person.about}
          </p>
        </Section>
        <Section title="Recent messages">
          {person.messages.length ? (
            <ul className="flex flex-col gap-2">
              {person.messages.map((m, i) => (
                <li
                  key={i}
                  className="rounded-md border border-border px-4 py-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-body font-medium text-foreground">
                      {m.from}
                    </span>
                    <Timestamp>{m.when}</Timestamp>
                  </div>
                  <p className="mt-1 text-label leading-relaxed text-muted-foreground">
                    {m.preview}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No recent messages with {person.name.split(" ")[0]}.</Empty>
          )}
        </Section>
      </div>

      <aside className="space-y-6">
        <Section title="Related">
          <dl className="flex flex-col gap-3">
            {person.related.map((r) => (
              <div key={r.label}>
                <SectionLabel as="dt">
                  {r.label}
                </SectionLabel>
                <dd className="mt-0.5 text-body text-foreground">{r.value}</dd>
              </div>
            ))}
          </dl>
        </Section>
        <Section title="Upcoming">
          {person.meetings.length ? (
            <ul className="flex flex-col gap-3">
              {person.meetings.map((mt, i) => (
                <li key={i}>
                  <div className="text-body text-foreground">{mt.title}</div>
                  <Timestamp className="mt-0.5 block">{mt.when}</Timestamp>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nothing scheduled.</Empty>
          )}
        </Section>
      </aside>
    </div>
  );
}

function Contact({ person }: { person: Person }) {
  const rows = [
    person.email ? { icon: Mail, label: "Email", value: person.email } : null,
    person.phone ? { icon: Phone, label: "Phone", value: person.phone } : null,
    { icon: MapPin, label: "Building", value: person.org },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: string }[];
  return (
    <div className="max-w-xl">
      <Section title="Contact information">
        <ul className="flex flex-col">
          {rows.map((r) => (
            <li
              key={r.label}
              className="flex items-center gap-4 border-b border-border py-3 last:border-b-0"
            >
              <r.icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              <span className="w-24 shrink-0 text-label text-muted-foreground">
                {r.label}
              </span>
              <span className="text-body text-foreground">{r.value}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

function Documents({ person }: { person: Person }) {
  return (
    <div className="max-w-2xl">
      <Section title="Shared documents">
        {person.documents.length ? (
          <ul className="flex flex-col gap-2">
            {person.documents.map((d) => (
              <li
                key={d.name}
                className="flex items-center justify-between gap-3 rounded-md border border-border px-4 py-3"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <FileText className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                  <span className="truncate text-body text-foreground">{d.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <Badge variant="secondary" className="font-normal">
                    {d.kind}
                  </Badge>
                  <Timestamp>{d.when}</Timestamp>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{person.name} hasn’t shared anything yet.</Empty>
        )}
      </Section>
    </div>
  );
}

function Messages({ person }: { person: Person }) {
  return (
    <div className="max-w-2xl">
      <Section title="Messages">
        {person.messages.length ? (
          <ul className="flex flex-col gap-2">
            {person.messages.map((m, i) => (
              <li key={i} className="rounded-md border border-border px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-body"><PersonName>{m.from}</PersonName></span>
                  <Timestamp>{m.when}</Timestamp>
                </div>
                <p className="mt-1 text-body leading-relaxed text-foreground">{m.preview}</p>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No messages with {person.name.split(" ")[0]} yet.</Empty>
        )}
      </Section>
    </div>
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

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-border px-4 py-8 text-center text-body text-muted-foreground">
      {children}
    </div>
  );
}

function Avatar({ person, className }: { person: Person; className?: string }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-primary font-medium text-primary-foreground",
        className,
      )}
      title={person.name}
    >
      {person.initials}
    </span>
  );
}

function SegmentItem({
  label,
  count,
  active,
}: {
  label: string;
  count: number;
  active?: boolean;
}) {
  return (
    <li>
      <button
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-body text-foreground hover:bg-muted",
          active && "bg-muted",
        )}
      >
        <span className="truncate">{label}</span>
        <Num
          className={cn(
            "rounded px-1.5 text-micro",
            active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          {count}
        </Num>
      </button>
    </li>
  );
}

function countAll(): number {
  return groupedPeople().reduce((n, g) => n + g.people.length, 0);
}
function countRole(role: Person["role"]): number {
  return groupedPeople().reduce(
    (n, g) => n + g.people.filter((p) => p.role === role).length,
    0,
  );
}
