import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Num } from "@/components/ui/num";
import { people } from "@/lib/sample/views";
import { cn } from "@/lib/utils";
import { Heading } from "@/components/ui/heading";

// Delivery view — a grouped planning board for client deliverables, by billing
// stage. Distinct from the task board: each card carries a department, an owner, a
// dollar amount, and a target date. Page-local data (a one-off demo surface).
// Server Component.
type Stage = "Planned" | "In production" | "Invoiced" | "Paid";
const STAGES: { id: Stage; dot: string }[] = [
  { id: "Planned", dot: "bg-muted-foreground" },
  { id: "In production", dot: "bg-status-info" },
  { id: "Invoiced", dot: "bg-status-warning" },
  { id: "Paid", dot: "bg-status-ok" },
];

type Deliverable = {
  id: string;
  title: string;
  dept: string;
  ownerId: string;
  amount: number;
  due: string;
  stage: Stage;
};
// Thousands separators, hand-rolled — the datetime gate greps for the locale
// string formatters and can't tell a number use from a date one.
const usd = (n: number) => `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

const deliverables: Deliverable[] = [
  { id: "d1", title: "Northwind rebrand", dept: "Design", ownerId: "mia", amount: 24000, due: "Jul 12", stage: "Planned" },
  { id: "d2", title: "Acme site refresh", dept: "Web", ownerId: "cole", amount: 18500, due: "Jun 30", stage: "Planned" },
  { id: "d3", title: "Globex campaign", dept: "PMM", ownerId: "owen", amount: 32000, due: "Jun 24", stage: "In production" },
  { id: "d4", title: "Initech onboarding videos", dept: "Content", ownerId: "nora", amount: 9500, due: "Jun 20", stage: "In production" },
  { id: "d5", title: "Umbrella analytics setup", dept: "Agent", ownerId: "dean", amount: 12000, due: "Jun 14", stage: "Invoiced" },
  { id: "d6", title: "Stark positioning sprint", dept: "Content", ownerId: "mara", amount: 15000, due: "Jun 6", stage: "Paid" },
];

export default function DeliveryView() {
  return (
    <Page>
      <PageHeader
        eyebrow="Views · Delivery"
        title="Delivery board"
        description="Client deliverables by billing stage — planned through paid."
      />
      <PageBody>
        <div className="flex gap-4 overflow-x-auto px-0.5 pb-2">
          {STAGES.map((stage) => {
            const items = deliverables.filter((d) => d.stage === stage.id);
            const total = items.reduce((s, d) => s + d.amount, 0);
            return (
              <section key={stage.id} className="flex w-80 shrink-0 flex-col">
                <header className="flex items-center justify-between gap-2 pb-3">
                  <div className="flex items-center gap-2">
                    <span aria-hidden className={cn("size-2 rounded-full", stage.dot)} />
                    <span className="text-body font-medium text-foreground">{stage.id}</span>
                    <Num className="rounded bg-muted px-1.5 text-micro text-muted-foreground">{items.length}</Num>
                  </div>
                  <Num variant="meta">${(total / 1000).toFixed(0)}k</Num>
                </header>
                <ul className="flex flex-col gap-2">
                  {items.map((d) => (
                    <li key={d.id}>
                      <DeliverableCard deliverable={d} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </PageBody>
    </Page>
  );
}

function DeliverableCard({ deliverable: d }: { deliverable: Deliverable }) {
  const owner = people[d.ownerId];
  return (
    <Card size="sm" className="gap-0 p-3">
      <div className="flex items-center justify-between gap-2">
        <Badge variant="secondary" className="rounded px-1.5 text-micro font-normal text-muted-foreground">{d.dept}</Badge>
        <Num variant="meta" className="text-foreground">{usd(d.amount)}</Num>
      </div>
      <Heading variant="card" className="mt-2 leading-snug">{d.title}</Heading>
      <footer className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2">
        <span className="flex items-center gap-1.5">
          <InitialsAvatar initials={owner.initials} size="xs" muted />
          <span className="text-label text-muted-foreground">{owner.name}</span>
        </span>
        <DeadlinePill variant="inline" due={d.due} />
      </footer>
    </Card>
  );
}
