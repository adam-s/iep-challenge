import Link from "next/link";
import {
  CalendarDays,
  CalendarRange,
  Columns3,
  Grid3x3,
  Inbox,
  LayoutDashboard,
  List,
  ListChecks,
  MessagesSquare,
  PenTool,
  SquareCheckBig,
  Table2,
  Timer,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

// Views — the gallery of ClickUp-style view archetypes, folded in from the proto
// and re-composed on the design system. The same work, re-lensed: lists, a board,
// dense tables, a decision matrix, a calendar, a timesheet, a dashboard, an inbox,
// chat, a whiteboard, and a task detail. Each is a Server Component built only on
// the registry primitives (no raw color, no hand-rolled rows). An index hub, the
// way /gallery and /compositions present their catalogs.

type ViewLink = { href: string; label: string; desc: string; icon: LucideIcon; group: string };

const VIEWS: ViewLink[] = [
  { group: "Lists", href: "/views/list", label: "List", desc: "Tasks grouped by status — the canonical grouped list.", icon: List },
  { group: "Lists", href: "/views/list-status", label: "Status list", desc: "One flat, status-forward list of every task.", icon: ListChecks },
  { group: "Lists", href: "/views/list-assignee", label: "By assignee", desc: "Weekly updates grouped by the person who owns them.", icon: Users },
  { group: "Boards", href: "/views/board", label: "Board", desc: "A kanban board — tasks by stage, drag mocked.", icon: Columns3 },
  { group: "Boards", href: "/views/delivery", label: "Delivery", desc: "A grouped planning board: invoiced vs. planned.", icon: Truck },
  { group: "Tables", href: "/views/table", label: "Table", desc: "A dense workflow-stage table with every column.", icon: Table2 },
  { group: "Tables", href: "/views/matrix", label: "Matrix", desc: "Decision matrix — impact · effort · urgency heatmap.", icon: Grid3x3 },
  { group: "Tables", href: "/views/editorial", label: "Editorial", desc: "A content calendar as a grouped table.", icon: CalendarRange },
  { group: "Time", href: "/views/calendar", label: "Calendar", desc: "A planner week view with positioned events.", icon: CalendarDays },
  { group: "Time", href: "/views/time", label: "Timesheet", desc: "Time tracking — a week grid plus a track-time panel.", icon: Timer },
  { group: "Overview", href: "/views/dashboard", label: "Dashboard", desc: "A PM overview: KPIs, a donut, and load bars.", icon: LayoutDashboard },
  { group: "Comms", href: "/views/inbox", label: "Inbox", desc: "Notifications grouped by recency.", icon: Inbox },
  { group: "Comms", href: "/views/chat", label: "Chat", desc: "A channel conversation with an AI summary.", icon: MessagesSquare },
  { group: "Canvas", href: "/views/whiteboard", label: "Whiteboard", desc: "A dotted canvas with a floating tool rail.", icon: PenTool },
  { group: "Detail", href: "/views/task", label: "Task detail", desc: "A single task — subtasks, properties, activity.", icon: SquareCheckBig },
];

const GROUPS = ["Lists", "Boards", "Tables", "Time", "Overview", "Comms", "Canvas", "Detail"];

export default function ViewsPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Workspace"
        title="Views"
        description="ClickUp-style view archetypes, folded in from the prototype and re-composed on the design system — the same work, re-lensed."
      />
      <PageBody>
        {GROUPS.map((g) => (
          <section key={g} className="space-y-3">
            <SectionLabel>{g}</SectionLabel>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {VIEWS.filter((v) => v.group === g).map((v) => (
                <Card key={v.href} asChild size="sm" className="p-4 transition-shadow hover:ring-1 hover:ring-foreground/20">
                  <Link href={v.href}>
                    <v.icon className="size-5 text-muted-foreground" strokeWidth={1.75} />
                    <Heading variant="card" as="h3" className="mt-2">{v.label}</Heading>
                    <p className="mt-1 text-label leading-relaxed text-muted-foreground">{v.desc}</p>
                  </Link>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </PageBody>
    </Page>
  );
}
