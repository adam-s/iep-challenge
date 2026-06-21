// Meeting prep — help the student (and parent) get ready, gently. The center of
// the page is the student's voice: a set of calm prompts framed as questions
// Alex can think about, each with a soft hint. A rail keeps the meeting facts
// and a plain-language rights reminder in view; the only verbatim regulation
// text lives inside the expand-to-read disclosure on that reminder.
//
// Full-width via Page + Columns(main-rail). Chrome is warm, plain-language,
// person-first; acronyms expanded where they'd otherwise appear.

import Link from "next/link";
import {
  ArrowLeft,
  CalendarHeart,
  Clock,
  Heart,
  MapPin,
  ScrollText,
  Sparkles,
} from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Num } from "@/components/ui/num";
import { Timestamp } from "@/components/ui/timestamp";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  familyChild,
  familyNextMeeting,
  meetingPrepPrompts,
  meetingPrepRights,
} from "@/lib/sample/family";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

export default function FamilyMeetingPrepPage() {
  const meeting = familyNextMeeting;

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
          <SectionLabel tone="accent" className="inline-flex items-center gap-1.5">
            <Sparkles className="size-3.5" strokeWidth={1.75} />
            Getting ready together
          </SectionLabel>
          <Heading variant="page" className="mt-2">
            Let’s help {familyChild.shortName} get ready.
          </Heading>
          <p className="mt-2 text-body leading-relaxed text-muted-foreground">
            The meeting goes best when {familyChild.shortName} has had a chance
            to think a little first. Read these together over dinner — there are
            no wrong answers, and nothing has to be written down.
          </p>
        </header>

        <Columns preset="main-rail" className="mt-8 [--rail-w:20rem]">
          {/* Main column — student-voice prompts as calm cards */}
          <div className="space-y-3">
            {meetingPrepPrompts.map((p, i) => (
              <Card key={p.id}>
                <div className="flex gap-4 px-6">
                  <Num variant="meta" className="mt-0.5">
                    {String(i + 1).padStart(2, "0")}
                  </Num>
                  <div className="min-w-0 flex-1">
                    <p className="text-body font-medium leading-snug text-foreground">
                      {p.prompt}
                    </p>
                    <p className="mt-1.5 text-body leading-relaxed text-muted-foreground">
                      {p.hint}
                    </p>
                  </div>
                </div>
              </Card>
            ))}

            <Card tone="accent">
              <div className="flex items-start gap-3 px-6">
                <Heart
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  strokeWidth={1.75}
                />
                <p className="text-body leading-relaxed text-foreground">
                  {familyChild.shortName} is welcome at the meeting and can share
                  any of this himself — or you can speak for him. Either is
                  completely fine.
                </p>
              </div>
            </Card>
          </div>

          {/* Rail — meeting facts + plain-language rights */}
          <Rail>
            <Card>
              <div className="px-6">
                <SectionLabel className="inline-flex items-center gap-1.5">
                  <CalendarHeart className="size-3.5" strokeWidth={1.75} />
                  The meeting
                </SectionLabel>
                <div className="mt-2 text-body font-semibold leading-snug text-foreground">
                  {meeting.title}
                </div>
                <div className="mt-3 space-y-1.5 text-label text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <Clock className="size-3.5 shrink-0" strokeWidth={1.75} />
                    <Timestamp variant="inline">{meeting.when}</Timestamp>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
                    {meeting.where}
                  </div>
                </div>
                <p className="mt-4 text-label leading-relaxed text-muted-foreground">
                  {meeting.blurb}
                </p>
              </div>
            </Card>

            <Card>
              <div className="px-6">
                <SectionLabel className="inline-flex items-center gap-1.5">
                  <ScrollText className="size-3.5" strokeWidth={1.75} />
                  Your rights, plainly
                </SectionLabel>
                <p className="mt-2 text-label leading-relaxed text-foreground">
                  {meetingPrepRights.plainText}
                </p>
                <Accordion type="single" collapsible className="mt-2">
                  <AccordionItem value="rights" className="border-b-0">
                    <AccordionTrigger className="text-label text-muted-foreground">
                      The regulation behind this
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="rounded-md border border-border bg-surface-sunk px-3 py-2">
                        <div className="font-mono text-micro text-muted-foreground">
                          {meetingPrepRights.citation.title}
                        </div>
                        <p className="mt-1 font-mono text-label leading-relaxed text-foreground">
                          {meetingPrepRights.citation.body}
                        </p>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </div>
            </Card>
          </Rail>
        </Columns>
      </PageBody>
    </Page>
  );
}
