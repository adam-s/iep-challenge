import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  Columns2,
  GitCompare,
  History,
  LayoutPanelLeft,
  PanelRightOpen,
  Route,
  ShieldAlert,
  Target,
  Waypoints,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";

// Compositions gallery — reusable LAYOUT/NAVIGATION patterns, each wired to a
// real IEP example. The index frames a tiny preview of each so the shape is
// legible before you open it. Pick the composition that matches the journey,
// not the screen.
type Composition = {
  href: string;
  icon: LucideIcon;
  title: string;
  pattern: string;
  when: string;
  preview: ReactNode;
};

const compositions: Composition[] = [
  {
    href: "/compositions/split-view",
    icon: Columns2,
    title: "Split view",
    pattern: "Persistent list beside a detail pane.",
    when: "A caseload you move through one student at a time without losing your place.",
    preview: <SplitPreview />,
  },
  {
    href: "/compositions/master-detail-drawer",
    icon: PanelRightOpen,
    title: "Master / detail drawer",
    pattern: "A table row opens a side drawer, not a new page.",
    when: "Triage where the table stays in view while you read one item next to it.",
    preview: <DrawerPreview />,
  },
  {
    href: "/compositions/hub-and-spoke",
    icon: Waypoints,
    title: "Hub & spoke",
    pattern: "A hub with framed previews into several spokes.",
    when: "A student or case home that branches into plan, evaluations, family, compliance.",
    preview: <HubPreview />,
  },
  {
    href: "/compositions/wizard",
    icon: LayoutPanelLeft,
    title: "Wizard",
    pattern: "Multi-step flow with a sidebar step map and progress.",
    when: "A long structured process — re-evaluation, intake — where each step reads on its own.",
    preview: <WizardPreview />,
  },
  {
    href: "/compositions/focus-mode",
    icon: Target,
    title: "Focus mode",
    pattern: "A single task on a calm canvas, minimal chrome.",
    when: "Live note-taking or one consequential edit where everything else is a distraction.",
    preview: <FocusPreview />,
  },
  {
    href: "/compositions/threshold-confirm",
    icon: ShieldAlert,
    title: "Threshold confirm",
    pattern: "A consequential action wrapped in ceremony, on the surface that shows the body.",
    when: "Issuing a notice, locking a plan — anything that starts a clock or binds a family.",
    preview: <ThresholdPreview />,
  },
  {
    href: "/compositions/revision-diff",
    icon: GitCompare,
    title: "Revision diff",
    pattern: "Two columns — what is leaving, what is coming in.",
    when: "Any plan amendment, goal edit, or notice revision the team has to approve.",
    preview: <DiffPreview />,
  },
  {
    href: "/compositions/time-cursor",
    icon: History,
    title: "Time cursor",
    pattern: "A draggable cursor across a year of plan history.",
    when: "Answering “what was in effect on that date?” for a parent or a due-process request.",
    preview: <TimePreview />,
  },
  {
    href: "/compositions/decision-tree",
    icon: Route,
    title: "Decision tree",
    pattern: "A flowchart that highlights the path walked so far.",
    when: "Eligibility, manifestation, IAES — branching determinations with named outcomes.",
    preview: <TreePreview />,
  },
];

export default function CompositionsIndexPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Reference"
        title="Compositions"
        description="Layout and navigation patterns that show how rooms relate. Each is wired to a real IEP example. Pick the composition that matches the journey, not the screen."
      />
      <PageBody>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {compositions.map((c) => (
            <li key={c.href}>
              <Card asChild className="group h-full gap-0 p-0 transition-colors hover:border-surface-accent-border">
              <Link href={c.href}>
                <div className="flex h-32 items-center justify-center overflow-hidden border-b border-border bg-surface-sunk p-4">
                  {c.preview}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center gap-2">
                    <c.icon
                      className="size-4 shrink-0 text-primary"
                      strokeWidth={1.75}
                    />
                    <Heading variant="card" as="h2">
                      {c.title}
                    </Heading>
                    <ArrowRight
                      className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                      strokeWidth={1.75}
                    />
                  </div>
                  <p className="mt-2 text-body leading-relaxed text-foreground">
                    {c.pattern}
                  </p>
                  <p className="mt-1.5 text-label leading-relaxed text-muted-foreground">
                    {c.when}
                  </p>
                </div>
              </Link>
              </Card>
            </li>
          ))}
        </ul>
      </PageBody>
    </Page>
  );
}

/* ── Miniature framed previews. Pure layout in tokens — no real data. ── */

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full w-full max-w-[200px] overflow-hidden rounded-md border border-border bg-card shadow-sm">
      {children}
    </div>
  );
}

function SplitPreview() {
  return (
    <Frame>
      <div className="w-1/3 space-y-1 border-r border-border bg-surface-sunk p-1.5">
        <div className="h-1.5 rounded-full bg-primary" />
        <div className="h-1.5 rounded-full bg-border" />
        <div className="h-1.5 rounded-full bg-border" />
      </div>
      <div className="flex-1 space-y-1.5 p-2">
        <div className="h-2 w-2/3 rounded-full bg-foreground/20" />
        <div className="h-1.5 w-full rounded-full bg-border" />
        <div className="h-1.5 w-5/6 rounded-full bg-border" />
      </div>
    </Frame>
  );
}

function DrawerPreview() {
  return (
    <Frame>
      <div className="flex-1 space-y-1.5 p-2">
        <div className="h-1.5 w-full rounded-full bg-border" />
        <div className="h-1.5 w-full rounded-full bg-primary" />
        <div className="h-1.5 w-full rounded-full bg-border" />
      </div>
      <div className="w-2/5 space-y-1.5 border-l border-surface-accent-border bg-surface-accent p-2">
        <div className="h-2 w-3/4 rounded-full bg-foreground/20" />
        <div className="h-1.5 w-full rounded-full bg-border" />
      </div>
    </Frame>
  );
}

function HubPreview() {
  return (
    <Frame>
      <div className="grid w-full grid-cols-2 gap-1.5 p-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="space-y-1 rounded-sm border border-border p-1.5"
          >
            <div className="h-1.5 w-2/3 rounded-full bg-foreground/20" />
            <div className="h-1 w-full rounded-full bg-border" />
          </div>
        ))}
      </div>
    </Frame>
  );
}

function WizardPreview() {
  return (
    <Frame>
      <div className="w-1/3 space-y-1.5 border-r border-border bg-surface-sunk p-2">
        <div className="flex items-center gap-1">
          <span className="size-2 rounded-full bg-primary" />
          <div className="h-1 flex-1 rounded-full bg-border" />
        </div>
        <div className="flex items-center gap-1">
          <span className="size-2 rounded-full bg-primary" />
          <div className="h-1 flex-1 rounded-full bg-border" />
        </div>
        <div className="flex items-center gap-1">
          <span className="size-2 rounded-full bg-border" />
          <div className="h-1 flex-1 rounded-full bg-border" />
        </div>
      </div>
      <div className="flex-1 space-y-1.5 p-2">
        <div className="h-2 w-2/3 rounded-full bg-foreground/20" />
        <div className="h-1.5 w-full rounded-full bg-border" />
        <div className="mt-2 h-3 w-1/2 rounded-sm bg-primary" />
      </div>
    </Frame>
  );
}

function FocusPreview() {
  return (
    <Frame>
      <div className="flex w-full items-center justify-center bg-surface-sunk p-2">
        <div className="w-2/3 space-y-1.5 rounded-md border border-border bg-card p-2 shadow-sm">
          <div className="h-2 w-3/4 rounded-full bg-foreground/20" />
          <div className="h-1.5 w-full rounded-full bg-border" />
          <div className="h-1.5 w-full rounded-full bg-border" />
        </div>
      </div>
    </Frame>
  );
}

function ThresholdPreview() {
  return (
    <Frame>
      <div className="flex w-full items-center justify-center p-2">
        <div className="w-3/4 space-y-1.5 rounded-md border border-status-overdue-border bg-status-overdue-surface p-2">
          <span className="block size-3 rounded-full bg-status-overdue/30" />
          <div className="h-1.5 w-full rounded-full bg-status-overdue/30" />
          <div className="ml-auto h-2.5 w-1/2 rounded-sm bg-status-overdue/50" />
        </div>
      </div>
    </Frame>
  );
}

function DiffPreview() {
  return (
    <Frame>
      <div className="grid w-full grid-cols-2 gap-1 p-1.5">
        <div className="space-y-1 rounded-sm bg-status-overdue-surface p-1.5">
          <div className="h-1 w-full rounded-full bg-status-overdue/40" />
          <div className="h-1 w-5/6 rounded-full bg-status-overdue/40" />
        </div>
        <div className="space-y-1 rounded-sm bg-status-ok-surface p-1.5">
          <div className="h-1 w-full rounded-full bg-status-ok/40" />
          <div className="h-1 w-5/6 rounded-full bg-status-ok/40" />
        </div>
      </div>
    </Frame>
  );
}

function TimePreview() {
  return (
    <Frame>
      <div className="flex w-full flex-col justify-center gap-2 p-3">
        <div className="relative h-1.5 rounded-full bg-muted">
          <div className="absolute inset-y-0 left-0 w-3/5 rounded-full bg-primary" />
          <span className="absolute left-3/5 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-card" />
        </div>
        <div className="h-1.5 w-2/3 rounded-full bg-border" />
      </div>
    </Frame>
  );
}

function TreePreview() {
  return (
    <Frame>
      <div className="flex w-full flex-col items-center justify-center gap-1 p-2">
        <span className="h-2.5 w-1/2 rounded-sm bg-primary" />
        <span className="h-2 w-px bg-border" />
        <div className="flex w-full items-start justify-center gap-2">
          <span className="h-2.5 w-1/3 rounded-sm bg-border" />
          <span className="h-2.5 w-1/3 rounded-sm bg-status-ok/40" />
        </div>
      </div>
    </Frame>
  );
}
