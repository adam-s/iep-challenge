// Welcome — empty-workspace onboarding. Three steps before the work, each a
// calm card with a number, an icon, a plain-language description, and one CTA.
// An "I'll set this up later" escape keeps it skippable. SSR-clean.

import Link from "next/link";
import { ArrowRight, ClipboardList, Inbox, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Num } from "@/components/ui/num";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

const STEPS = [
  {
    icon: Users,
    title: "Bring your caseload in",
    description:
      "Pull your roster from the district directory or upload a spreadsheet. Tag who's yours and who you co-teach.",
    cta: "Import roster",
  },
  {
    icon: ClipboardList,
    title: "Pick up work already in progress",
    description:
      "Open drafts, pending notices, and anything overdue will land in your inbox. Nothing is lost in the move.",
    cta: "See my inbox",
  },
  {
    icon: Inbox,
    title: "Tell us how families reach you",
    description:
      "Email, phone, or through a translator — set your defaults once, and override them per family when it matters.",
    cta: "Set preferences",
  },
] as const;

export default function WelcomePage() {
  return (
    <div className="flex-1 px-6 py-16">
      <div className="mx-auto max-w-2xl">
        <SectionLabel tone="accent">
          Welcome
        </SectionLabel>
        <Heading variant="page" className="mt-2">
          Three steps. Then the work.
        </Heading>
        <p className="mt-3 text-body leading-relaxed text-muted-foreground">
          A short setup so the workspace knows your caseload, the work you
          already have in flight, and how to reach the families you serve. You
          can skip anything and come back to it.
        </p>

        <ol className="mt-8 space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Card className="transition-colors hover:bg-surface-sunk">
                <div className="flex flex-col gap-4 px-6 lg:flex-row lg:items-start">
                  <div className="flex flex-1 items-start gap-4">
                    <Num variant="meta" className="mt-1">
                      {String(i + 1).padStart(2, "0")}
                    </Num>
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-accent text-primary">
                      <s.icon className="size-5" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <Heading variant="card" as="h2">
                        {s.title}
                      </Heading>
                      <p className="mt-1 text-body leading-relaxed text-muted-foreground">
                        {s.description}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full shrink-0 lg:w-auto"
                  >
                    {s.cta}
                    <ArrowRight className="size-3.5" strokeWidth={2} />
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ol>

        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-1 text-body text-muted-foreground hover:text-foreground"
        >
          I’ll set this up later — take me in
          <ArrowRight className="size-3.5" strokeWidth={2} />
        </Link>
      </div>
    </div>
  );
}
