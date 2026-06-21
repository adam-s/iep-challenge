import { CalendarClock, CheckCircle2, Info } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Callout } from "@/components/ui/callout";
import { Button } from "@/components/ui/button";
import { Specimen, Variants, Variant } from "../gallery-kit";

export default function CardsGalleryPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Components"
        title="Card & panels"
        description="The container for a single grouped record. Tone tints the whole card to carry a status; size sets its density. StatCard and Callout are the two specialized panels built on the same surface."
      />
      <PageBody>
        <Specimen
          title="Card tones"
          note="A card picks a tone, never a hand-rolled tint. default is the neutral panel; accent is the single indigo highlight; the four status tones tint the surface to match the state of the record inside."
          api='tone="default | accent | ok | warning | overdue | info"'
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card tone="default">
              <CardHeader>
                <CardTitle>default</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">
                The neutral panel for a grouped record.
              </CardContent>
            </Card>
            <Card tone="accent">
              <CardHeader>
                <CardTitle>accent</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">
                The one indigo highlight — draws the eye to the next step.
              </CardContent>
            </Card>
            <Card tone="ok">
              <CardHeader>
                <CardTitle>ok</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">
                Consent is on file and the plan is current.
              </CardContent>
            </Card>
            <Card tone="warning">
              <CardHeader>
                <CardTitle>warning</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">
                The annual review is due within thirty days.
              </CardContent>
            </Card>
            <Card tone="overdue">
              <CardHeader>
                <CardTitle>overdue</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">
                The reevaluation date has passed — act now.
              </CardContent>
            </Card>
            <Card tone="info">
              <CardHeader>
                <CardTitle>info</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">
                The evaluation is in progress with the team.
              </CardContent>
            </Card>
          </div>
        </Specimen>

        <Specimen
          title="Size"
          note="default is the body workhorse; sm tightens the padding and gap for dense lists and grids of many cards."
          api='size="default | sm"'
        >
          <Variants>
            <Variant label='size="default"'>
              <Card className="w-64">
                <CardHeader>
                  <CardTitle>Annual review</CardTitle>
                </CardHeader>
                <CardContent className="text-muted-foreground">
                  Scheduled for the student and their family.
                </CardContent>
              </Card>
            </Variant>
            <Variant label='size="sm"'>
              <Card size="sm" className="w-64">
                <CardHeader>
                  <CardTitle>Annual review</CardTitle>
                </CardHeader>
                <CardContent className="text-muted-foreground">
                  Scheduled for the student and their family.
                </CardContent>
              </Card>
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="StatCard"
          note="A single KPI tile — a small label, a large mono value, and an optional unit, delta line, and sparkline. The one atomic unit for a dashboard metric; tone colors the delta."
          api="{ label, value, unit?, delta?, tone?, spark? }"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Active plans" value={128} />
            <StatCard
              label="On track"
              value={94}
              unit="%"
              sub="+3 this term"
              tone="ok"
              spark={[80, 82, 85, 88, 90, 92, 94]}
            />
            <StatCard
              label="Reviews due"
              value={7}
              sub="within 30 days"
              tone="warning"
            />
            <StatCard
              label="Overdue"
              value={2}
              sub="needs attention"
              tone="overdue"
              spark={[0, 1, 1, 0, 2, 3, 2]}
            />
          </div>
        </Specimen>

        <Specimen
          title="Callout"
          note="A tinted panel for a reminder, note, or inline status message. Pass a lucide icon, a title, body copy, and an optional action. Tone maps to the canonical surfaces; the one box for 'highlighted note'."
          api="{ tone?, icon?, title?, children, action? }"
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Callout
              tone="accent"
              icon={Info}
              title="Next step"
              action={<Button size="sm">Open the draft</Button>}
            >
              The team has finished its review. Open the draft to add your
              comments before the meeting.
            </Callout>
            <Callout tone="ok" icon={CheckCircle2} title="Consent recorded">
              The family signed consent for the evaluation on May 14.
            </Callout>
            <Callout tone="warning" icon={CalendarClock} title="Review due soon">
              This plan’s annual review is due within thirty days. Schedule a
              meeting time that works for the family.
            </Callout>
          </div>
        </Specimen>
      </PageBody>
    </Page>
  );
}
