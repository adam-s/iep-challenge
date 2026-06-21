/**
 * TEMP — Slice 1 · B component lab. A gallery of vendored shadcn atoms + our domain
 * atoms in the Teal theme, in isolation. /lab (under Experiments). Delete at Stage E.
 */
import { type ReactNode } from "react";
import { CircleAlert, Clock, Mail } from "lucide-react";
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Badge,
  StatusPill,
  DeadlinePill,
  StatCard,
  Section,
  SectionLabel,
  Callout,
  WorkflowRail,
  Timestamp,
  Text,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Tabs,
  TabsList,
  TabsTrigger,
  Input,
  Textarea,
  Field,
  FormDialog,
  StateTimeline,
  type StateTimelineNode,
  Avatar,
  AvatarFallback,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@keystone/ui";

// Fixed reference for relative Timestamps so the lab renders deterministically.
const LAB_NOW = new Date("2026-05-30T12:00:00Z");

function Row(props: { readonly label: string; readonly children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <p className="text-sm font-medium text-muted-foreground">{props.label}</p>
      <div className="flex flex-wrap items-center gap-3">{props.children}</div>
    </section>
  );
}

// A matter's workflows as a nested tree (shape mirrors the `complex` seed: m-max).
const SAMPLE_TREE: readonly StateTimelineNode[] = [
  {
    id: "eval",
    title: "Evaluation",
    status: "active",
    actor: "Evan Ng",
    children: [
      { id: "eval-proposed", title: "Proposed", status: "done", when: "May 12" },
      { id: "eval-reed", title: "REED in progress", status: "active", actor: "Evan Ng", detail: "review of existing data" },
      { id: "eval-consent", title: "Consent", status: "future" },
      { id: "eval-report", title: "Report", status: "future" },
    ],
  },
  { id: "consent", title: "Parent consent", status: "terminal", actor: "Pat Mendez", when: "May 14", detail: "granted" },
  { id: "elig", title: "Eligibility", status: "terminal", when: "May 20", detail: "eligible — SLD" },
  {
    id: "ard",
    title: "ARD / IEP",
    status: "active",
    blockedBy: [{ reason: "case manager + LEA signatures" }],
    children: [
      { id: "ard-proposed", title: "Proposed", status: "done", when: "May 15" },
      { id: "ard-notice", title: "Notice sent", status: "done", when: "May 16" },
      { id: "ard-meeting", title: "Meeting held", status: "done", when: "May 21" },
      { id: "ard-signing", title: "Adjourned — collecting signatures", status: "active", detail: "1 of 3 signed" },
      { id: "ard-active", title: "In effect", status: "future" },
    ],
  },
  { id: "amend", title: "Amendment", status: "active", detail: "under review" },
  { id: "refused", title: "Re-eval consent", status: "denied", when: "Apr 02", detail: "refused" },
];

function StateTimelineDemo() {
  return (
    <div className="rounded-lg border p-4">
      <StateTimeline nodes={SAMPLE_TREE} className="max-w-xl" />
    </div>
  );
}

export function LabPage() {
  return (
    <div className="grid max-w-3xl gap-6">
      <h1 className="text-xl font-semibold text-foreground">Component lab</h1>

      <Row label="Button — variants">
        <Button>Default</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="link">Link</Button>
      </Row>
      <Row label="Button — sizes">
        <Button size="sm">Small</Button>
        <Button>Default</Button>
        <Button size="lg">Large</Button>
        <Button disabled>Disabled</Button>
      </Row>

      <Row label="Badge — shadcn variants">
        <Badge>Default</Badge>
        <Badge variant="secondary">Secondary</Badge>
        <Badge variant="destructive">Destructive</Badge>
        <Badge variant="outline">Outline</Badge>
      </Row>

      <Row label="StatusPill — icon + color + label (legible without color)">
        <StatusPill tone="success">Signed</StatusPill>
        <StatusPill tone="warning">Excused</StatusPill>
        <StatusPill tone="danger">Missing</StatusPill>
        <StatusPill tone="info">In review</StatusPill>
        <StatusPill tone="neutral">Draft</StatusPill>
      </Row>

      <section className="grid gap-3">
        <p className="text-sm font-medium text-muted-foreground">Forms harness — Field (label + control + hint/error, auto a11y)</p>
        <div className="grid max-w-md gap-4 rounded-lg border p-4">
          <Field label="Student name" hint="As it appears on the IEP.">
            <Input placeholder="Ada Lovelace" />
          </Field>
          <Field label="Email" icon={Mail} required>
            <Input type="email" placeholder="name@example.com" />
          </Field>
          <Field label="Notes" hint="Optional.">
            <Textarea placeholder="Add context…" />
          </Field>
          <Field label="Parent email" error="Enter a valid email address.">
            <Input defaultValue="not-an-email" />
          </Field>
        </div>
      </section>

      <section className="grid gap-3">
        <p className="text-sm font-medium text-muted-foreground">Forms harness — FormDialog (modal form: pinned header / scroll body / footer)</p>
        <div className="flex">
          <FormDialog
            trigger={<Button variant="outline">New note</Button>}
            title="Add a note"
            description="Attach a note to this student."
            onSubmit={(e) => e.preventDefault()}
            saveLabel="Add note"
          >
            <div className="grid gap-4">
              <Field label="Title" required>
                <Input placeholder="Short summary" />
              </Field>
              <Field label="Details" hint="Markdown supported.">
                <Textarea placeholder="Write the note…" />
              </Field>
            </div>
          </FormDialog>
        </div>
      </section>

      <section className="grid gap-3">
        <p className="text-sm font-medium text-muted-foreground">StateTimeline — matter workflows as a nested tree (click a step → detail on the right)</p>
        <StateTimelineDemo />
      </section>

      <Row label="DeadlinePill — pill variant (one Clock, toned by urgency)">
        <DeadlinePill label="Annual review" due="in 21 days" tone="neutral" />
        <DeadlinePill label="Annual review" due="in 5 days" tone="warning" />
        <DeadlinePill label="Annual review" due="9 days overdue" tone="danger" />
        <DeadlinePill due="May 30" tone="neutral" />
      </Row>
      <Row label="DeadlinePill — inline variant (borderless, for dense rows)">
        <DeadlinePill label="Re-eval" due="in 30 days" tone="neutral" />
        <DeadlinePill label="Re-eval" due="in 6 days" tone="warning" />
        <DeadlinePill label="Re-eval" due="overdue" tone="danger" />
      </Row>

      <Row label="StatCard — labelled value tile (tone tints the value, label always names it)">
        {/* equal height = container concern: items-stretch makes every tile match the tallest */}
        <div className="flex w-full flex-wrap items-stretch gap-3">
          <StatCard className="w-44" label="Placement" value="Resource room" />
          <StatCard className="w-44" label="Signatures" value="5 of 8" hint="3 roles missing" tone="warning" />
          <StatCard className="w-44" label="Next annual" value="May 30, 2026" />
          <StatCard className="w-44" label="Overdue" value="2" hint="re-eval clocks" tone="danger" />
        </div>
      </Row>

      <Row label="Section / SectionLabel — titled sub-block (optional top divider)">
        <Card className="w-96">
          <CardContent className="grid gap-4 pt-6">
            <Section label="Services">
              <Text tone="muted">Reading 5×45m · Speech 2×30m</Text>
            </Section>
            <Section label="Team" divided>
              <Text tone="muted">Case manager · Parent · SpEd teacher</Text>
            </Section>
            <Section divided>
              <SectionLabel>Label on its own</SectionLabel>
            </Section>
          </CardContent>
        </Card>
      </Row>

      <Row label="Callout — tinted panel with icon + copy + optional action ('your next action')">
        <div className="grid w-full max-w-md gap-3">
          <Callout tone="accent" icon={CircleAlert} title="Your next action" action={<Button size="sm">Send §300.322 notice</Button>}>
            The meeting can't be convened until the 7-field notice is sent.
          </Callout>
          <Callout tone="neutral" icon={Clock} title="Waiting on the parent">
            Notice sent 5 days ago — awaiting acknowledgement before scheduling.
          </Callout>
          <Callout tone="warning" icon={CircleAlert}>
            Annual review is due in 5 days.
          </Callout>
        </div>
      </Row>

      <Row label="WorkflowRail — IEP lifecycle stepper + branches + your-next-action">
        <Card className="w-full max-w-2xl">
          <CardContent className="pt-6">
            <WorkflowRail
              current="in_meeting"
              steps={[
                { state: "proposed", label: "Proposed" },
                { state: "notice_pending", label: "Notice" },
                { state: "in_meeting", label: "Meeting" },
                { state: "adjourned_recording", label: "Signatures" },
                { state: "active", label: "In force", kind: "terminal-success" },
              ]}
              branches={[
                { state: "recess_pending", label: "Recess — parent disagreement", kind: "danger" },
                { label: "Withdrawn", kind: "neutral" },
              ]}
              nextAction={{
                mine: true,
                title: "Record meeting consensus",
                detail: "All required §300.321 roles are present — quorum is met.",
                action: <Button size="sm">Reach consensus</Button>,
              }}
            />
          </CardContent>
        </Card>
      </Row>

      <Row label="Timestamp — semantic <time>, absolute or relative (Intl, snapshot-stable via now)">
        <Text tone="muted">
          Absolute: <Timestamp value="2026-05-20" tone="default" /> · Relative past:{" "}
          <Timestamp value="2026-05-25" relative now={LAB_NOW} /> · Future:{" "}
          <Timestamp value="2026-06-02" relative now={LAB_NOW} /> · Far out:{" "}
          <Timestamp value="2026-08-30" relative now={LAB_NOW} />
        </Text>
      </Row>

      <Row label="Controls — Input · Tabs · Select · Avatar">
        <Input placeholder="Search…" className="w-56" />
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">One</TabsTrigger>
            <TabsTrigger value="b">Two</TabsTrigger>
            <TabsTrigger value="c">Three</TabsTrigger>
          </TabsList>
        </Tabs>
        <Select defaultValue="x">
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="x">Option one</SelectItem>
            <SelectItem value="y">Option two</SelectItem>
          </SelectContent>
        </Select>
        <Avatar>
          <AvatarFallback>JS</AvatarFallback>
        </Avatar>
      </Row>

      <Row label="Table — shadcn (static)">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Signed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Parent</TableCell>
              <TableCell>
                <StatusPill tone="success">Signed</StatusPill>
              </TableCell>
              <TableCell className="text-muted-foreground">2026-05-20</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Special-ed teacher</TableCell>
              <TableCell>
                <StatusPill tone="danger">Missing</StatusPill>
              </TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Row>

      <Row label="Card">
        <Card className="w-80">
          <CardHeader>
            <CardTitle>Card title</CardTitle>
            <CardDescription>A description in muted text.</CardDescription>
          </CardHeader>
          <CardContent>
            <Text tone="muted">Card body content sits here.</Text>
          </CardContent>
          <CardFooter className="gap-2">
            <Button size="sm">Confirm</Button>
            <Button variant="outline" size="sm">
              Cancel
            </Button>
          </CardFooter>
        </Card>
      </Row>
    </div>
  );
}
