import Link from "next/link";
import { ArrowDown, ArrowLeft, CalendarDays, Hash, ShieldCheck } from "lucide-react";
import { Page, PageHeader, PageBody } from "@/components/page";
import { StateRibbon, type RibbonBranch } from "@/components/ui/state-ribbon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Num } from "@/components/ui/num";
import { PersonName } from "@/components/ui/person-name";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { canPerform } from "@/lib/personas";
import { getViewerPersona } from "@/lib/viewer";
import { FindingsWorksheet } from "./_components/findings-worksheet";
import {
  eligibilityLifecycle,
  eligibilityStudent,
} from "@/lib/sample/eval-workflow";
import { SectionLabel } from "@/components/ui/section";

// The off-path terminals the eligibility decision can divert to, each with its
// terminal tone — so the ribbon shows the whole shape of the decision, not just
// the happy path. Defined here (the surface) alongside the next-action gate.
const ELIGIBILITY_BRANCHES: RibbonBranch[] = [
  {
    state: "not_eligible",
    label: "Not eligible",
    kind: "terminal-alarm",
    detail: "At least one finding is answered no — the basis is documented and the family is notified.",
  },
  {
    state: "more_data",
    label: "More data needed",
    kind: "terminal-neutral",
    detail: "A finding is unresolved — the team gathers or revisits data before deciding.",
  },
  {
    state: "consent_refused",
    label: "Consent refused",
    kind: "terminal-neutral",
    detail: "The family declined the evaluation — the process closes unless the district overrides.",
  },
];

export default async function EligibilityPage() {
  const persona = await getViewerPersona();
  // The next step is to record the determination. Whoever can determine owns it;
  // the binding verb itself lives on the worksheet below (which renders the body
  // being committed), so the action is a Link down to it — never a commit here.
  const ownsDecision = canPerform(persona, "eligibility.determine");

  return (
    <Page>
      <PageHeader
        eyebrow="Identification · Eligibility"
        title="Three findings, one decision."
        description="To start a plan, the team agrees on three things, each with evidence. Answer the findings, write the basis, and the decision is ready to record."
      />
      <PageBody>
        <nav className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Link
            href="/pipeline"
            className="inline-flex items-center gap-1 hover:underline"
          >
            <ArrowLeft className="size-3" strokeWidth={1.75} />
            Pipeline
          </Link>
          <span>·</span>
          <span className="text-foreground">
            {eligibilityStudent.shortName} · eligibility
          </span>
        </nav>

        <ContextStrip />

        <Card size="sm" className="px-4">
          <StateRibbon
            steps={eligibilityLifecycle.steps}
            current={eligibilityLifecycle.current}
            branches={ELIGIBILITY_BRANCHES}
            nextAction={{
              title: ownsDecision
                ? "Record the eligibility decision once the team agrees on all three findings."
                : "Record the eligibility decision",
              owner: "Dr. Park · evaluator",
              mine: ownsDecision,
              detail: ownsDecision
                ? "Answer the three findings below, write the basis, then record the decision."
                : "The findings are being worked through with the team.",
              action: ownsDecision ? (
                <Button size="sm" asChild>
                  <Link href="#findings">
                    Go to the findings
                    <ArrowDown strokeWidth={1.75} />
                  </Link>
                </Button>
              ) : undefined,
            }}
          />
        </Card>

        <div id="findings" className="scroll-mt-6">
          <FindingsWorksheet />
        </div>
      </PageBody>
    </Page>
  );
}

function ContextStrip() {
  return (
    <Card size="sm" className="flex-row flex-wrap items-center gap-x-5 gap-y-3 px-4">
      <span className="inline-flex items-center gap-2">
        <InitialsAvatar name={eligibilityStudent.fullName} size="sm" />
        <span>
          <PersonName className="block">
            {eligibilityStudent.fullName}
          </PersonName>
          <span className="block text-label text-muted-foreground">
            {eligibilityStudent.grade} · {eligibilityStudent.building}
          </span>
        </span>
      </span>
      <span className="hidden h-8 w-px bg-border md:block" />
      <Meta icon={Hash} label="Case">
        <Num>{eligibilityStudent.caseNumber}</Num>
      </Meta>
      <Meta icon={ShieldCheck} label="Evaluator">
        <PersonName>{eligibilityStudent.evaluator}</PersonName>
      </Meta>
      <Meta icon={CalendarDays} label="Decision meeting" className="md:ml-auto">
        {eligibilityStudent.meeting}
      </Meta>
    </Card>
  );
}

function Meta({
  icon: Icon,
  label,
  children,
  className,
}: {
  icon: typeof Hash;
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={className}>
      <SectionLabel className="flex items-center gap-1.5">
        <Icon className="size-3" strokeWidth={1.75} />
        {label}
      </SectionLabel>
      <span className="mt-0.5 block text-body text-foreground">{children}</span>
    </span>
  );
}
