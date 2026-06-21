import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  FolderClock,
  Stethoscope,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { Badge } from "@/components/ui/badge";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { MeterBar } from "@/components/ui/meter-bar";
import { Num } from "@/components/ui/num";

// Hub & spoke — a student home (the hub) with framed previews into four spokes.
// Each preview shows the shape of that room before you walk into it, so the hub
// tells you the state of the case at a glance. Pure navigation; server-rendered.
type Spoke = {
  href: string;
  icon: LucideIcon;
  title: string;
  accent: string;
  preview: React.ReactNode;
};

const spokes: Spoke[] = [
  {
    href: "/compositions/split-view?id=alex-r",
    icon: FileText,
    title: "Plan",
    accent: "Goals, services, accommodations.",
    preview: (
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <DeadlinePill label="Annual review" due="Thu May 14" tone="warning" />
        </div>
        <p className="text-label leading-relaxed text-muted-foreground">
          Two goal drafts open for team comment. Reading-fluency aim raised to
          70 wpm.
        </p>
      </div>
    ),
  },
  {
    href: "/compositions/wizard",
    icon: Stethoscope,
    title: "Evaluations",
    accent: "Initial, re-evaluation, supplemental.",
    preview: (
      <div className="space-y-2">
        <div className="flex items-baseline gap-2">
          <Num className="text-title text-foreground">
            2
          </Num>
          <span className="text-label text-muted-foreground">
            pending family signature
          </span>
        </div>
        <p className="text-label leading-relaxed text-muted-foreground">
          Re-evaluation window opens in June. Existing data review started.
        </p>
      </div>
    ),
  },
  {
    href: "/compositions/threshold-confirm",
    icon: Users,
    title: "Family",
    accent: "Contacts, communication log, preferences.",
    preview: (
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <InitialsAvatar name="Elena Rivera" size="xs" muted />
          <span className="text-body text-foreground">Rivera family</span>
          <Badge variant="outline" tone="ok" className="ml-auto font-normal">
            Consent on file
          </Badge>
        </div>
        <p className="text-label leading-relaxed text-muted-foreground">
          Last reply yesterday. Prefers English by email, Spanish by phone.
        </p>
      </div>
    ),
  },
  {
    href: "/compositions/time-cursor",
    icon: FolderClock,
    title: "Compliance",
    accent: "Year-end audit, signatures, notices.",
    preview: (
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-label text-muted-foreground">On track</span>
          <Num className="text-label text-foreground">
            97%
          </Num>
        </div>
        <MeterBar value={97} max={100} />
        <p className="text-label leading-relaxed text-muted-foreground">
          Three flagged items to sign off by month-end.
        </p>
      </div>
    ),
  },
];

export default function HubAndSpokePage() {
  return (
    <Page>
      <Link
        href="/compositions"
        className="mt-6 inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" strokeWidth={1.75} />
        Compositions
      </Link>
      <PageHeader
        eyebrow="Composition · Hub & spoke"
        title="One hub. Framed views into four spokes."
        description="The hub gives you the shape of the case. Each spoke is a different room you can walk into — and each preview tells you what you'll find there."
      />
      <PageBody>
        <Card className="flex-row items-center gap-4 p-4">
          <InitialsAvatar name="Alex Rivera" size="lg" />
          <div>
            <Heading variant="section">
              Alex Rivera
            </Heading>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-body text-muted-foreground">
              <Badge variant="secondary" className="font-normal">
                Grade 3
              </Badge>
              <span>IEP · specific learning disability</span>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {spokes.map((s) => (
            <Card asChild key={s.title} className="group gap-0 p-6 transition-colors hover:border-surface-accent-border">
            <Link href={s.href}>
              <div className="flex items-center gap-2">
                <s.icon
                  className="size-4 shrink-0 text-primary"
                  strokeWidth={1.75}
                />
                <Heading variant="card">
                  {s.title}
                </Heading>
                <ArrowRight
                  className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  strokeWidth={1.75}
                />
              </div>
              <div className="mt-4 flex-1 rounded-lg border border-border bg-background p-4">
                {s.preview}
              </div>
              <p className="mt-3 text-label text-muted-foreground">{s.accent}</p>
            </Link>
            </Card>
          ))}
        </div>
      </PageBody>
    </Page>
  );
}
