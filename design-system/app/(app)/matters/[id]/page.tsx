import Link from "next/link";
import {
  ArrowRight,
  CalendarPlus,
  FileText,
  MessageSquare,
  SquarePen,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PersonName } from "@/components/ui/person-name";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card } from "@/components/ui/card";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { EmptyState } from "@/components/ui/empty-state";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { SectionLabel } from "@/components/ui/section";
import { StateTimeline, type StateTimelineNode } from "@/components/ui/state-timeline";
import { Timestamp } from "@/components/ui/timestamp";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Timeline } from "@/components/ui/timeline";
import { ViewTabs } from "@/components/ui/view-tabs";
import { canPerform, type PersonaKind } from "@/lib/personas";
import { getViewerPersona } from "@/lib/viewer";
import {
  caseManager,
  family,
  FILE_KIND_TONE,
  getMatter,
  matters,
  matterTabs,
  OPEN_MATTER_IDS,
  services,
  STATUS_LABEL,
  STATUS_TONE,
  type Matter,
  type MatterTab,
  type MatterTeamMember,
} from "@/lib/sample/matters";
import { OpenMatters, type OpenMatterTab } from "../open-matters";
import { RecordHeader } from "@/components/ui/record-header";

// Matter workspace — the spine the app organizes a case around, and the home for
// the closable open-records RecordTabs. An async Server Component: it reads the
// viewer cookie to gate write affordances (a parent sees a read-only matter;
// staff see the verbs they hold) and server-renders the sub-view via ?tab=. The
// only client island is the open-records tab bar, which owns the open-SET.
export default async function MatterWorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const persona = await getViewerPersona();
  const matter = getMatter(id);
  const tab: MatterTab = matterTabs.find((t) => t === sp.tab) ?? "Files";

  // Seed the open-records bar from the OPEN_MATTER_IDS, in caseload order.
  const openSeed: OpenMatterTab[] = matters
    .filter((m) => (OPEN_MATTER_IDS as readonly string[]).includes(m.id))
    .map((m) => ({ id: m.id, label: m.student }));

  return (
    <div className="flex min-h-0 w-full flex-col">
      {/* The closable open-records folder-tab bar (client island). */}
      <OpenMatters initial={openSeed} activeId={matter.id} activeLabel={matter.student} />

      {/* Identity strip — who the case is about + the team + the next clock. */}
      <IdentityStrip matter={matter} persona={persona} />

      {/* Sub-views — server-rendered via ?tab=, keeping the surface SSR-clean. */}
      <ViewTabs
        className="px-6 lg:px-8"
        activeId={tab}
        tabs={matterTabs.map((t) => ({
          id: t,
          label: t,
          count:
            t === "Files"
              ? matter.files.length
              : t === "Workflows"
                ? matter.workflows.length
                : undefined,
          href: `/matters/${matter.id}?tab=${t}`,
        }))}
      />

      <div className="px-6 py-6 lg:px-8">
        {tab === "Files" ? <Files matter={matter} /> : null}
        {tab === "Workflows" ? <Workflows matter={matter} /> : null}
        {tab === "Timeline" ? <ActivityTimeline matter={matter} /> : null}
      </div>
    </div>
  );
}

// ── Identity strip ────────────────────────────────────────────────────────────

function IdentityStrip({
  matter,
  persona,
}: {
  matter: Matter;
  persona: PersonaKind;
}) {
  const cm = caseManager(matter);
  const svc = services(matter);
  const fam = family(matter);
  const pending = pendingActionFor(matter, persona);

  return (
    <RecordHeader
      className="px-6 lg:px-8"
      avatar={<InitialsAvatar initials={matter.studentInitials} size="lg" />}
      backHref="/matters"
      backLabel="← Matters"
      title={matter.student}
      status={
        <Badge variant="outline" tone={STATUS_TONE[matter.status]}>
          {STATUS_LABEL[matter.status]}
        </Badge>
      }
      meta={<span>{matter.grade} · {matter.school}</span>}
      actions={
        <>
          <DeadlinePill
            label={matter.deadline.label}
            due={matter.deadline.due}
            tone={matter.deadline.tone}
          />
          {/* Write affordances gate on the viewer — a parent sees only "Message",
              staff who can schedule/edit see those verbs (see lib/personas). */}
          <div className="flex flex-wrap gap-2">
            {canPerform(persona, "plan.message") ? (
              <Button size="sm">
                <MessageSquare /> Message team
              </Button>
            ) : null}
            {canPerform(persona, "meeting.schedule") ? (
              <Button variant="outline" size="sm">
                <CalendarPlus /> Schedule
              </Button>
            ) : null}
            {canPerform(persona, "plan.edit") ? (
              <Button variant="outline" size="sm">
                <SquarePen /> Edit plan
              </Button>
            ) : null}
          </div>
        </>
      }
    >
      {/* The team — case manager, services, family — as small role-labelled avatars. */}
      <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
        {cm ? <TeamGroup label="Case manager" members={[cm]} /> : null}
        {svc.length ? <TeamGroup label="Services" members={svc} /> : null}
        {fam.length ? <TeamGroup label="Family" members={fam} /> : null}
      </div>

      {/* Pending action the viewer owns — surfaced as a Callout, only if theirs. */}
      {pending ? (
        <Callout
          tone={pending.tone}
          icon={pending.icon}
          title={pending.title}
          className="mt-4"
          action={
            <Button size="sm" variant="outline" asChild>
              <Link href={pending.href}>
                {pending.cta} <ArrowRight />
              </Link>
            </Button>
          }
        >
          {pending.body}
        </Callout>
      ) : null}
    </RecordHeader>
  );
}

function TeamGroup({
  label,
  members,
}: {
  label: string;
  members: MatterTeamMember[];
}) {
  return (
    <div>
      <SectionLabel className="mb-2">{label}</SectionLabel>
      <ul className="flex flex-wrap gap-x-5 gap-y-3">
        {members.map((m) => (
          <li key={`${m.relation}-${m.name}`} className="flex items-center gap-2">
            <InitialsAvatar initials={m.initials} size="sm" muted />
            <div className="min-w-0 leading-tight">
              <PersonName truncate className="block text-label">
                {m.name}
              </PersonName>
              <div className="truncate text-micro text-muted-foreground">
                {m.relation}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Files ─────────────────────────────────────────────────────────────────────

function Files({ matter }: { matter: Matter }) {
  if (!matter.files.length) {
    return (
      <EmptyState
        icon={FileText}
        title="No documents yet"
        description={`Nothing has been filed on ${matter.student}'s matter so far.`}
      />
    );
  }
  return (
    <div className="max-w-3xl overflow-hidden rounded-xl ring-1 ring-foreground/10">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-4">Document</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Added by</TableHead>
            <TableHead className="px-4 text-right">Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {matter.files.map((f) => (
            <TableRow key={f.id}>
              <TableCell className="px-4">
                <span className="flex min-w-0 items-center gap-2">
                  <FileText
                    className="size-4 shrink-0 text-muted-foreground"
                    strokeWidth={1.75}
                  />
                  <span className="truncate font-medium text-foreground">
                    {f.name}
                  </span>
                </span>
              </TableCell>
              <TableCell>
                <Badge variant="outline" tone={FILE_KIND_TONE[f.kind]}>
                  {f.kind}
                </Badge>
              </TableCell>
              <TableCell className="text-muted-foreground">{f.by}</TableCell>
              <TableCell className="px-4 text-right">
                <Timestamp>{f.when}</Timestamp>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// ── Workflows ───────────────────────────────────────────────────────────────────

// A matter's workflows interlock (a reevaluation alongside an annual review), so
// they read best as ONE nested chronology rather than N separate ribbons: each
// workflow is a parent node, its steps the children. (The horizontal StateRibbon
// stays on single-workflow surfaces like eligibility/manifestation.)
function workflowToNode(w: Matter["workflows"][number]): StateTimelineNode {
  const curIdx = w.steps.findIndex((s) => s.state === w.current);
  const isTerminal = w.steps[curIdx]?.kind === "terminal-success";
  return {
    id: w.id,
    title: w.title,
    status: isTerminal ? "terminal" : "active",
    detail: w.statusLabel,
    children: w.steps.map((s, i) => ({
      id: `${w.id}:${s.state}`,
      title: s.label,
      status:
        i < curIdx
          ? "done"
          : i === curIdx
            ? s.kind === "terminal-success"
              ? "terminal"
              : "active"
            : "future",
      // The active step carries the "next step" line; the waiting-on owner, if
      // any, becomes its actor so it reads "<owner> · <next step>".
      ...(i === curIdx ? { actor: w.waitingOn, detail: w.nextStep } : {}),
    })),
  };
}

function Workflows({ matter }: { matter: Matter }) {
  // Prefer the authored nested tree (workflows embedding child workflows under a
  // step — a reevaluation's Consent step holds the consent workflow); fall back
  // to a flat workflow→steps build for matters without one.
  const nodes = matter.stateTree ?? matter.workflows.map(workflowToNode);
  if (!nodes.length) {
    return (
      <EmptyState
        title="No active workflows"
        description="Nothing is in flight on this matter right now."
      />
    );
  }
  return (
    <Card className="max-w-3xl p-6">
      <StateTimeline nodes={nodes} />
    </Card>
  );
}

// ── Timeline ─────────────────────────────────────────────────────────────────────
// An activity feed built directly on the Timeline primitive, one block per day.
// (Intentionally inline — does not import any shared activity-feed component.)

function ActivityTimeline({ matter }: { matter: Matter }) {
  if (!matter.activity.length) {
    return (
      <EmptyState
        title="No activity yet"
        description="Events on this matter will show up here as the case moves."
      />
    );
  }
  return (
    <div className="max-w-2xl space-y-8">
      {matter.activity.map((day) => (
        <Timeline
          key={day.day}
          heading={day.day}
          entries={day.events.map((e) => ({
            id: e.id,
            title: e.title,
            detail: e.detail,
            when: e.when,
            tone: e.tone,
          }))}
        />
      ))}
    </div>
  );
}

// ── Pending-action derivation ────────────────────────────────────────────────────
// The one place that decides whether the *viewer* owns a pending action on this
// matter. Mirrors the rights model: the verb is gated by canPerform, and the
// copy/route differ by who's looking (family acknowledges/responds; staff act).
// Returns null when the viewer has nothing pending here — no Callout then.

type PendingAction = {
  tone: "accent" | "warning" | "overdue" | "info";
  icon: typeof MessageSquare;
  title: string;
  body: string;
  cta: string;
  href: string;
};

function pendingActionFor(
  matter: Matter,
  persona: PersonaKind,
): PendingAction | null {
  // Family: a consent awaiting their response on this matter.
  if (canPerform(persona, "consent.respond")) {
    const consent = matter.workflows.find(
      (w) => w.id === "w-consent" && w.current === "sent",
    );
    if (consent) {
      return {
        tone: "warning",
        icon: SquarePen,
        title: "A consent form is waiting for you",
        body: "The school has asked for your written permission. Open it to read what's being proposed and respond.",
        cta: "Open to read and respond",
        href: `/matters/${matter.id}?tab=Workflows`,
      };
    }
    return null;
  }

  // Evaluator: an eligibility determination this matter is waiting on.
  if (
    canPerform(persona, "eligibility.determine") &&
    matter.status === "evaluation"
  ) {
    const evalWf = matter.workflows.find((w) => w.current === "eligibility");
    if (evalWf) {
      return {
        tone: "overdue",
        icon: SquarePen,
        title: "Eligibility determination is due",
        body: "The evaluation is complete and the team is waiting on the determination. Open the workflow to record it.",
        cta: "Open to record",
        href: `/matters/${matter.id}?tab=Workflows`,
      };
    }
  }

  // Case manager / administrator: a meeting to convene before the clock runs out.
  if (canPerform(persona, "meeting.schedule") && matter.status === "review") {
    return {
      tone: "accent",
      icon: CalendarPlus,
      title: "Annual review is coming up",
      body: `Hold the meeting before ${matter.deadline.due.replace(/^due /, "")} and finalize the plan in the same session.`,
      cta: "Open the workflow",
      href: `/matters/${matter.id}?tab=Workflows`,
    };
  }

  return null;
}
