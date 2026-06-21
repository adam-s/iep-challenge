import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Page } from "@/components/page";
import { Wizard } from "./wizard";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

// Wizard — a multi-step process with a sidebar step map and a progress bar.
// The corridor with its rooms numbered: you can step back, but each room reads
// on its own. Step state and the Back/Next controls are interactive, so the
// whole flow lives in a "use client" child.
export default function WizardPage() {
  return (
    <Page>
      <Link
        href="/compositions"
        className="mt-6 inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" strokeWidth={1.75} />
        Compositions
      </Link>
      <div className="border-b border-border py-8">
        <SectionLabel>
          Composition · Wizard
        </SectionLabel>
        <Heading variant="page" className="mt-1">
          A long process, one room at a time.
        </Heading>
        <p className="mt-2 max-w-2xl text-body text-muted-foreground">
          Worked example: opening a three-year re-evaluation. The step map keeps
          the whole corridor visible while you work inside one room.
        </p>
      </div>
      <div className="py-8">
        <Wizard />
      </div>
    </Page>
  );
}
