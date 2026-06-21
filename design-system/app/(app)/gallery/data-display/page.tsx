import { Page, PageBody, PageHeader } from "@/components/page";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Row } from "@/components/ui/row";
import { Timeline } from "@/components/ui/timeline";
import { MeterBar } from "@/components/ui/meter-bar";
import { Sparkline } from "@/components/ui/sparkline";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { StateRibbon } from "@/components/ui/state-ribbon";
import { StateTimeline } from "@/components/ui/state-timeline";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Badge } from "@/components/ui/badge";
import { Timestamp } from "@/components/ui/timestamp";
import { formatDate } from "@/lib/datetime";
import { Specimen, Variant, Variants } from "../gallery-kit";

// Data-display catalog — the read-side primitives. Every specimen renders the
// closed component in the variants a builder can reach, with a "when to use"
// note so the right one gets picked instead of a hand-rolled table or chip.

export default function DataDisplayGalleryPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Components"
        title="Data display"
        description="The read-side primitives — tables, list rows, the activity timeline, the meter and sparkline, statutory-clock pills, the lifecycle ribbon, and the initials avatar. Each shows status through tokens, never an invented color."
      />
      <PageBody>
        <Specimen
          title="Table"
          note="Dense, scannable records — a caseload roster, a service log, a meeting list. Compose Table › TableHeader/TableBody › TableRow › TableHead/TableCell. Reach for a list of Rows instead when each line is a tappable destination rather than a grid of fields."
          api="Table · TableHeader · TableBody · TableRow · TableHead · TableCell"
        >
          <div className="rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Case manager</TableHead>
                  <TableHead>Next review</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium text-foreground">Maria Alvarez</TableCell>
                  <TableCell className="text-muted-foreground">Casey Liu</TableCell>
                  <TableCell><Timestamp>{formatDate("2026-06-12")}</Timestamp></TableCell>
                  <TableCell className="text-right">
                    <Badge variant="outline" tone="ok">On track</Badge>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium text-foreground">Devon Carter</TableCell>
                  <TableCell className="text-muted-foreground">Casey Liu</TableCell>
                  <TableCell><Timestamp>{formatDate("2026-06-03")}</Timestamp></TableCell>
                  <TableCell className="text-right">
                    <Badge variant="outline" tone="warning">Review soon</Badge>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium text-foreground">Aisha Rahman</TableCell>
                  <TableCell className="text-muted-foreground">Sam Davies</TableCell>
                  <TableCell><Timestamp>{formatDate("2026-05-22")}</Timestamp></TableCell>
                  <TableCell className="text-right">
                    <Badge variant="outline" tone="overdue">Overdue</Badge>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </Specimen>

        <Specimen
          title="Row"
          note="The one list-row atom — a mail list, the people directory, a comment thread, a file list. Each line is the same markup. Set `active` for the selected item (indigo left-marker + sunk fill). `interactive` toggles the hover affordance; `asChild` lets the row become a Link or button without losing its styling."
          api="active? · interactive? · asChild?"
        >
          <div className="max-w-xl overflow-hidden rounded-lg border border-border">
            <Row>
              <InitialsAvatar name="Maria Alvarez" size="sm" />
              <div className="min-w-0">
                <div className="text-body text-foreground">Maria Alvarez</div>
                <div className="text-label text-muted-foreground">Annual review draft shared</div>
              </div>
            </Row>
            <Row active>
              <InitialsAvatar name="Devon Carter" size="sm" />
              <div className="min-w-0">
                <div className="text-body text-foreground">Devon Carter</div>
                <div className="text-label text-muted-foreground">Consent for evaluation received</div>
              </div>
            </Row>
            <Row>
              <InitialsAvatar name="Aisha Rahman" size="sm" />
              <div className="min-w-0">
                <div className="text-body text-foreground">Aisha Rahman</div>
                <div className="text-label text-muted-foreground">Progress note added by Sam Davies</div>
              </div>
            </Row>
            <Row interactive={false}>
              <InitialsAvatar name="Pat Rivera" size="sm" muted />
              <div className="min-w-0">
                <div className="text-body text-foreground">Pat Rivera</div>
                <div className="text-label text-muted-foreground">Read-only — non-interactive row</div>
              </div>
            </Row>
          </div>
        </Specimen>

        <Specimen
          title="Timeline"
          note="A vertical activity feed — audit events, revision history, a service log. Pass already-grouped entries; an optional `heading` renders a day divider. Each entry takes a `tone` dot so a missed deadline or a completed step reads at a glance."
          api='entries[{ id, title, detail?, when, tone? }] · heading?'
        >
          <div className="max-w-xl">
            <Timeline
              heading="May 28, 2026"
              entries={[
                {
                  id: "1",
                  title: "Casey Liu shared the draft IEP",
                  detail: "Sent to Pat Rivera for review",
                  when: "9:14 AM",
                  tone: "info",
                },
                {
                  id: "2",
                  title: "Pat Rivera acknowledged receipt",
                  detail: "Family confirmed the meeting time works",
                  when: "11:02 AM",
                  tone: "ok",
                },
                {
                  id: "3",
                  title: "Consent for evaluation still pending",
                  detail: "Reminder scheduled for tomorrow",
                  when: "2:40 PM",
                  tone: "warning",
                },
                {
                  id: "4",
                  title: "Annual review window closed",
                  detail: "Re-open requires administrator sign-off",
                  when: "4:18 PM",
                  tone: "overdue",
                },
              ]}
            />
          </div>
        </Specimen>

        <Specimen
          title="MeterBar"
          note="A value-against-cap bar — weekly service minutes against a caseload cap, hours logged against an allotment. Fill color derives from thresholds (over cap → overdue, ≥90% → warning, else accent) unless you pass an explicit `status`."
          api="value · max · status?"
        >
          <div className="flex max-w-md flex-col gap-4">
            <Variants>
              <Variant label="under cap — value=18 max=30">
                <div className="w-48"><MeterBar value={18} max={30} /></div>
              </Variant>
            </Variants>
            <Variants>
              <Variant label="near cap — value=28 max=30 (≥90%)">
                <div className="w-48"><MeterBar value={28} max={30} /></div>
              </Variant>
            </Variants>
            <Variants>
              <Variant label="over cap — value=34 max=30">
                <div className="w-48"><MeterBar value={34} max={30} /></div>
              </Variant>
            </Variants>
          </div>
        </Specimen>

        <Specimen
          title="Sparkline"
          note="A tiny inline trend — progress-monitoring probe scores, a weekly minutes trend. Pure SVG, no chart dependency. The stroke is currentColor, so set the color with a text-* token (e.g. text-status-ok). Defaults to the accent."
          api='data[] · width? · height? · className'
        >
          <Variants>
            <Variant label="default (accent)">
              <Sparkline data={[4, 6, 5, 8, 7, 9, 11]} />
            </Variant>
            <Variant label='className="text-status-ok" (gaining)'>
              <Sparkline data={[3, 4, 4, 6, 7, 8, 10]} className="text-status-ok" />
            </Variant>
            <Variant label='className="text-status-overdue" (declining)'>
              <Sparkline data={[10, 9, 9, 7, 6, 4, 3]} className="text-status-overdue" />
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="DeadlinePill"
          note="A statutory-clock badge — the legal due date is always visible. Tone is the urgency only (neutral / warning / alarm), derived upstream from the deadline computation, never invented at the call site."
          api="label · due? · tone?"
        >
          <Variants>
            <Variant label='tone="neutral"'>
              <DeadlinePill label="Annual review" due="due Jun 12" tone="neutral" />
            </Variant>
            <Variant label='tone="warning"'>
              <DeadlinePill label="Eligibility decision" due="due in 5 days" tone="warning" />
            </Variant>
            <Variant label='tone="alarm"'>
              <DeadlinePill label="Consent timeline" due="2 days overdue" tone="alarm" />
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="StateRibbon"
          note="A workflow lifecycle as a horizontal stepper. The happy path is `steps`; `current` is highlighted and earlier steps read as complete. Terminal steps tint by kind (success / neutral / alarm). `waitingOn` adds a caption; `branches` lists off-path states as muted chips so the user sees they exist without cluttering the rail."
          api="steps[{ state, label, kind? }] · current · waitingOn? · branches?"
        >
          <div className="max-w-3xl">
            <StateRibbon
              current="evaluation"
              waitingOn="Dr. Priya Chen to schedule the assessment"
              branches={["Consent declined", "Records review only"]}
              steps={[
                { state: "referral", label: "Referral" },
                { state: "consent", label: "Consent" },
                { state: "evaluation", label: "Evaluation" },
                { state: "eligibility", label: "Eligibility" },
                { state: "iep", label: "IEP in place", kind: "terminal-success" },
              ]}
            />
          </div>
        </Specimen>

        <Specimen
          title="StateTimeline"
          note="A NESTED workflow chronology — sub-steps and child workflows under a parent, with a rail running through the dot column. Use it when a record has multiple interlocking workflows (a reevaluation that spawns a consent, an annual review stacked alongside). Each node carries a status (done / active / future / terminal / denied), an owner + detail, a timestamp (or a NOW marker on the active step), and optional blockers or a CTA. Reach for StateRibbon instead for a single linear lifecycle."
          api="nodes[{ id, title, status, when?, actor?, detail?, blockedBy?, cta?, children? }]"
        >
          <div className="max-w-2xl">
            <StateTimeline
              nodes={[
                {
                  id: "reeval",
                  title: "Triennial reevaluation — REED started May 15",
                  status: "active",
                  when: "May 27, 11:39 PM",
                  detail: "§300.301–§300.306 · evaluation pipeline",
                  children: [
                    { id: "reeval-propose", title: "Propose", status: "done" },
                    {
                      id: "reeval-reed",
                      title: "REED",
                      status: "active",
                      when: "May 15, 10:00 AM",
                      actor: "ARD team",
                      detail: "Decide what new assessments are needed (or none)",
                    },
                    {
                      id: "reeval-consent",
                      title: "Consent",
                      status: "future",
                      children: [
                        {
                          id: "consent-wf",
                          title: "Consent to reevaluate Yusuf — sent May 20",
                          status: "active",
                          when: "May 27, 11:39 PM",
                          detail: "§300.300 · informed parental consent",
                          children: [
                            {
                              id: "consent-requested",
                              title: "Requested",
                              status: "active",
                              when: "May 20, 11:00 AM",
                              actor: "Family",
                              detail: "Grant or refuse in writing — services pause until granted",
                              blockedBy: [{ reason: "Awaiting the family’s signature" }],
                            },
                            { id: "consent-granted", title: "Granted", status: "terminal" },
                          ],
                        },
                      ],
                    },
                    { id: "reeval-test", title: "Test", status: "future" },
                    { id: "reeval-report", title: "Report", status: "future" },
                    { id: "reeval-handoff", title: "Eligibility →", status: "terminal" },
                  ],
                },
                {
                  id: "ard",
                  title: "Annual review — stack with reeval if possible",
                  status: "active",
                  when: "May 27, 11:39 PM",
                  detail: "§300.323–§300.324 · annual review",
                  children: [
                    {
                      id: "ard-propose",
                      title: "Propose",
                      status: "active",
                      actor: "Case manager",
                      detail: "Compose the meeting notice, then send it from the notice itself",
                      cta: { label: "Open notice →", href: "#" },
                    },
                    { id: "ard-notice", title: "Notice", status: "future" },
                    { id: "ard-meet", title: "Meet", status: "future" },
                    { id: "ard-agree", title: "Agree", status: "future" },
                    { id: "ard-sign", title: "Sign", status: "future" },
                    { id: "ard-active", title: "Active", status: "terminal" },
                  ],
                },
              ]}
            />
          </div>
        </Specimen>

        <Specimen
          title="InitialsAvatar"
          note="The indigo initials circle used across the sidebar, topbar, list rows, and detail headers. Pass `initials` directly or `name` to derive them. `muted` renders a neutral grey circle — e.g. an email sender rather than the signed-in person."
          api="name? · initials? · size? · muted?"
        >
          <div className="flex flex-col gap-4">
            <Variants>
              <Variant label='size="xs"'>
                <InitialsAvatar name="Casey Liu" size="xs" />
              </Variant>
              <Variant label='size="sm"'>
                <InitialsAvatar name="Casey Liu" size="sm" />
              </Variant>
              <Variant label='size="md" (default)'>
                <InitialsAvatar name="Casey Liu" size="md" />
              </Variant>
              <Variant label='size="lg"'>
                <InitialsAvatar name="Casey Liu" size="lg" />
              </Variant>
            </Variants>
            <Variants>
              <Variant label="muted (neutral)">
                <InitialsAvatar name="Pat Rivera" size="md" muted />
              </Variant>
              <Variant label='initials="DC" (explicit)'>
                <InitialsAvatar initials="DC" size="md" />
              </Variant>
            </Variants>
          </div>
        </Specimen>
      </PageBody>
    </Page>
  );
}
