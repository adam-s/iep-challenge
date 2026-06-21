// Consents (permissions) — pending up top as full signing surfaces, signed
// history below. Each pending consent renders its full body ABOVE the signing
// affordance (see SignConsent), so a binding verb never ships on a surface that
// doesn't show what's being bound. Chrome is warm and plain-language; verbatim
// regulation text appears only inside the expand-to-read disclosure.
//
// Full-width via Page; the reading column is capped left-aligned (a reading
// measure on a block, not a centered page).

import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Card } from "@/components/ui/card";
import { formatDate } from "@/lib/datetime";
import { familyConsents } from "@/lib/sample/family";
import { SignConsent } from "./sign-consent";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

export default function FamilyConsentsPage() {
  const pending = familyConsents.filter((c) => !c.signed);
  const signed = familyConsents.filter((c) => c.signed);

  return (
    <Page>
      <PageBody>
        <Link
          href="/family"
          className="inline-flex items-center gap-1.5 text-body text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.75} />
          Home
        </Link>

        <header className="mt-3 max-w-2xl">
          <Heading variant="page">
            {pending.length === 0
              ? "Nothing's waiting on you."
              : pending.length === 1
                ? "One thing to read."
                : `${pending.length} things to read.`}
          </Heading>
          <p className="mt-2 text-body leading-relaxed text-muted-foreground">
            Permissions stay short and in plain language. You can say no to any
            of these — nothing about Alex’s plan will change.
          </p>
        </header>

        <div className="mt-6 max-w-3xl space-y-4">
          {pending.map((c) => (
            <SignConsent key={c.id} consent={c} />
          ))}
        </div>

        {signed.length ? (
          <section className="mt-12 max-w-3xl">
            <SectionLabel>
              Already signed
            </SectionLabel>
            <Card className="mt-3 py-0">
              <ul className="divide-y divide-border">
                {signed.map((c) => (
                  <li
                    key={c.id}
                    className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <CheckCircle2
                          className="size-3.5 shrink-0 translate-y-0.5 text-status-ok"
                          strokeWidth={1.75}
                        />
                        <span className="text-body text-foreground">{c.title}</span>
                      </div>
                      <div className="ml-6 text-label text-muted-foreground">
                        {c.what}
                      </div>
                    </div>
                    <span className="shrink-0 text-label text-muted-foreground">
                      Signed by {c.signedBy} ·{" "}
                      {c.signedAt ? formatDate(c.signedAt, { year: "always" }) : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        ) : null}

        <p className="mt-8 max-w-2xl text-body leading-relaxed text-muted-foreground">
          Whatever you sign, you can change later. If something was signed by
          mistake, your case manager can walk you through how to take it back.
        </p>
      </PageBody>
    </Page>
  );
}
