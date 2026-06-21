import { notFound } from "next/navigation";
import Link from "next/link";
import {
  AtSign,
  CalendarClock,
  Check,
  CircleDot,
  FileDiff,
  GitMerge,
  GraduationCap,
  Paperclip,
  School,
  ShieldAlert,
  Smile,
} from "lucide-react";
import { Columns, Rail } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card } from "@/components/ui/card";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { Heading } from "@/components/ui/heading";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Num } from "@/components/ui/num";
import { PersonName } from "@/components/ui/person-name";
import { RecordHeader } from "@/components/ui/record-header";
import { SectionLabel } from "@/components/ui/section";
import { Timestamp } from "@/components/ui/timestamp";
import { ViewTabs } from "@/components/ui/view-tabs";
import { PERSONAS, canPerform } from "@/lib/personas";
import { getViewerPersona } from "@/lib/viewer";
import { cn } from "@/lib/utils";
import {
  CHANGE_STATE,
  POSTURE,
  SECTION_CHANGE,
  getChange,
  hasDissent,
  isReady,
  requiredSigners,
  signedCount,
  waitingOn,
  type ChangeEvent,
  type IepChange,
  type SectionChange,
} from "@/lib/sample/changes";

// Change conversation — an IEP revision rendered as a GitHub pull request. THE
// surface the product idea is built on. Wears the same crown as every record
// (RecordHeader + ViewTabs), then a main column (the conversation / plan diff /
// signatures, by ?tab=) beside a context Rail (the §300.321 roster, labels,
// properties, linked request). The "merge box" is re-cast as the activation gate:
// the last required signature activates the plan. An async Server Component — it
// reads the viewer to gate the Activate affordance (a parent sees it read-only).

const TABS = ["Conversation", "Plan", "Signatures"] as const;
type Tab = (typeof TABS)[number];

// Small toned square carrying the diff sign (+ / ~ / =) — the status surface+fg,
// never a raw tint.
const SIGN_CLS: Record<SectionChange, string> = {
  added: "bg-status-ok-surface text-status-ok-fg",
  modified: "bg-status-warning-surface text-status-warning-fg",
  unchanged: "bg-muted text-muted-foreground",
};

export default async function ChangePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const change = getChange(id);
  if (!change) notFound();
  const persona = await getViewerPersona();
  const canActivate = canPerform(persona, "meeting.schedule");
  const tab: Tab = TABS.find((t) => t === sp.tab) ?? "Conversation";
  const meta = CHANGE_STATE[change.state];
  const changedSections = change.sections.filter((s) => s.change !== "unchanged").length;

  return (
    <div className="flex min-h-0 w-full flex-col px-6 lg:px-8">
      <RecordHeader
        avatar={<InitialsAvatar initials={change.studentInitials} size="lg" />}
        backHref="/changes"
        backLabel="← IEP changes"
        title={
          <>
            {change.title}{" "}
            <span className="font-normal text-muted-foreground">#{change.number}</span>
          </>
        }
        status={
          <Badge variant="outline" tone={meta.tone}>
            <meta.icon /> {meta.label}
          </Badge>
        }
        meta={
          <span>
            <PersonName tone="secondary">{change.author}</PersonName> wants to activate
            this revision of {change.student}&apos;s IEP · {change.grade} · {change.school}
          </span>
        }
        actions={
          change.due !== "—" ? (
            <DeadlinePill label="Meeting / due" due={change.due} tone="warning" />
          ) : null
        }
      />

      <ViewTabs
        activeId={tab}
        tabs={TABS.map((t) => ({
          id: t,
          label: t === "Plan" ? "Plan changes" : t,
          count:
            t === "Conversation"
              ? change.comments
              : t === "Plan"
                ? changedSections
                : requiredSigners(change).length,
          href: `/changes/${change.id}?tab=${t}`,
        }))}
      />

      <div className="py-6">
        <Columns preset="main-rail" className="[--rail-w:18rem]">
          <div className="min-w-0 space-y-4">
            {tab === "Conversation" ? (
              <>
                {hasDissent(change) ? <DissentBanner /> : null}
                <Conversation change={change} />
                <ActivationGate change={change} canActivate={canActivate} />
                <Composer viewerInitials={PERSONAS[persona].initials} />
              </>
            ) : null}
            {tab === "Plan" ? <PlanDiff change={change} /> : null}
            {tab === "Signatures" ? (
              <>
                <Roster change={change} />
                <ActivationGate change={change} canActivate={canActivate} />
              </>
            ) : null}
          </div>
          <Rail>
            <RosterRail change={change} />
            <ContextRail change={change} />
          </Rail>
        </Columns>
      </div>
    </div>
  );
}

// ── the plan "diff" ─────────────────────────────────────────────────────────────

function PlanDiff({ change }: { change: IepChange }) {
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
      <div className="flex items-center gap-2 border-b border-border bg-surface-sunk px-4 py-2 text-label font-medium text-muted-foreground">
        <FileDiff className="size-4" strokeWidth={1.75} /> Proposed plan · §300.320
        <span className="ml-auto font-normal">
          <Num variant="meta">{change.sections.length}</Num> sections
        </span>
      </div>
      {change.sections.map((s) => {
        const c = SECTION_CHANGE[s.change];
        return (
          <div
            key={s.label}
            className="flex items-start gap-3 border-b border-border px-4 py-3 last:border-b-0"
          >
            <span
              className={cn(
                "mt-0.5 grid size-5 shrink-0 place-items-center rounded font-mono text-label font-semibold",
                SIGN_CLS[s.change],
              )}
              aria-hidden
            >
              {c.sign}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <Heading variant="card" as="h3">{s.label}</Heading>
                <span className="text-label text-muted-foreground">{s.cite}</span>
              </div>
              <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">{s.summary}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── conversation feed (comments + sign / opened events) ──────────────────────────

function Conversation({ change }: { change: IepChange }) {
  return (
    <div className="space-y-4">
      {change.events.map((ev, i) => (
        <EventItem key={i} ev={ev} />
      ))}
    </div>
  );
}

function EventItem({ ev }: { ev: ChangeEvent }) {
  if (ev.kind === "comment") {
    return (
      <div className="flex gap-3">
        <InitialsAvatar name={ev.author} size="sm" muted className="mt-0.5" />
        <Card size="sm" className="min-w-0 flex-1 gap-0 p-0">
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-sunk px-3 py-2 text-label">
            <PersonName>{ev.author}</PersonName>
            <span className="text-muted-foreground">
              commented <Timestamp variant="inline">{ev.ago}</Timestamp>
            </span>
            <Badge variant="outline" className="font-normal text-muted-foreground">
              {ev.role}
            </Badge>
          </div>
          <p className="px-3 py-2 text-body leading-relaxed text-foreground">{ev.body}</p>
        </Card>
      </div>
    );
  }
  if (ev.kind === "signed") {
    const p = POSTURE[ev.posture];
    return (
      <div className="ml-1 flex items-center gap-3 border-l-2 border-border pl-4">
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", SIGN_DOT[p.tone])}>
          <p.icon className="size-3.5" strokeWidth={2} />
        </span>
        <p className="text-label text-muted-foreground">
          <PersonName>{ev.author}</PersonName> ({ev.role}) signed —{" "}
          <span className="font-medium text-foreground">{p.label.toLowerCase()}</span> ·{" "}
          <Timestamp variant="inline">{ev.ago}</Timestamp>
        </p>
      </div>
    );
  }
  // opened
  return (
    <div className="ml-1 flex items-center gap-3 border-l-2 border-border pl-4">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-status-warning-surface text-status-warning-fg">
        <CalendarClock className="size-3.5" strokeWidth={2} />
      </span>
      <p className="text-label text-muted-foreground">
        <PersonName>{ev.author}</PersonName> opened this change ·{" "}
        <Timestamp variant="inline">{ev.ago}</Timestamp>
      </p>
    </div>
  );
}

// Tone → soft circular icon background, for the sign/opened event dots.
const SIGN_DOT: Record<string, string> = {
  ok: "bg-status-ok-surface text-status-ok-fg",
  warning: "bg-status-warning-surface text-status-warning-fg",
  overdue: "bg-status-overdue-surface text-status-overdue-fg",
  neutral: "bg-muted text-muted-foreground",
  info: "bg-status-info-surface text-status-info-fg",
};

// ── the activation gate (the "merge box") ────────────────────────────────────────

function ActivationGate({
  change,
  canActivate,
}: {
  change: IepChange;
  canActivate: boolean;
}) {
  const need = requiredSigners(change).length;
  const have = signedCount(change);
  const waiting = waitingOn(change);
  const ready = isReady(change);
  const active = change.state === "active";

  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
      <div className="flex items-start gap-3 border-b border-border p-4">
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full",
            ready || active
              ? "bg-status-ok-surface text-status-ok-fg"
              : "bg-status-warning-surface text-status-warning-fg",
          )}
        >
          {ready || active ? <Check className="size-4" strokeWidth={2.5} /> : <CircleDot className="size-4" strokeWidth={2} />}
        </span>
        <div className="min-w-0 flex-1">
          <Heading variant="card" as="h3">
            {active
              ? "All required signatures collected"
              : `${have} of ${need} required signatures`}
          </Heading>
          <p className="mt-0.5 text-label text-muted-foreground">
            {active
              ? "This plan is active and in effect (HEAD)."
              : ready
                ? "Every §300.321 required team member has signed."
                : `Waiting on ${waiting.map((s) => s.name).join(", ")}.`}
          </p>
        </div>
      </div>
      <div className="flex items-start gap-3 p-4">
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full",
            active ? "bg-surface-accent text-primary" : "bg-muted text-muted-foreground",
          )}
        >
          <GitMerge className="size-4" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <Heading variant="card" as="h3">
            {active ? "Activated — merged to the student's record" : "Activate the IEP"}
          </Heading>
          <p className="mt-0.5 text-label text-muted-foreground">
            {active
              ? "The revision became the active plan."
              : "Activating merges this revision into the active plan (advances HEAD)."}
          </p>
        </div>
        {!active && canActivate ? (
          <Button size="sm" disabled={!ready}>
            <GitMerge /> Activate plan
          </Button>
        ) : null}
      </div>
    </div>
  );
}

// ── dissent → PWN banner ────────────────────────────────────────────────────────

function DissentBanner() {
  return (
    <Callout tone="overdue" icon={ShieldAlert} title="Dissent recorded">
      A required member disagreed. The district will proceed and issue a{" "}
      <span className="font-medium text-foreground">Prior Written Notice</span> (§300.503);
      the family keeps all dispute-resolution rights.
    </Callout>
  );
}

// ── composer ────────────────────────────────────────────────────────────────────

function Composer({ viewerInitials }: { viewerInitials: string }) {
  return (
    <div className="flex gap-3">
      <InitialsAvatar initials={viewerInitials} size="sm" className="mt-0.5" />
      <div className="min-w-0 flex-1 overflow-hidden rounded-xl ring-1 ring-foreground/10">
        <p className="px-3 pt-3 text-label text-muted-foreground">Leave a comment</p>
        <div className="flex items-center gap-3 px-3 py-3 text-muted-foreground">
          <Paperclip className="size-4" strokeWidth={1.75} />
          <AtSign className="size-4" strokeWidth={1.75} />
          <Smile className="size-4" strokeWidth={1.75} />
          <Button size="sm" className="ml-auto">Comment</Button>
        </div>
      </div>
    </div>
  );
}

// ── signatures roster (the Signatures tab body) ──────────────────────────────────

function Roster({ change }: { change: IepChange }) {
  if (!change.signers.length) {
    return (
      <Callout tone="neutral" title="Not sent for signatures yet">
        This change is still a draft — the §300.321 team is added when it&apos;s opened for review.
      </Callout>
    );
  }
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
      <div className="border-b border-border bg-surface-sunk px-4 py-2">
        <SectionLabel>Reviewers · §300.321 team</SectionLabel>
      </div>
      {change.signers.map((s) => {
        const p = POSTURE[s.posture];
        return (
          <div key={s.name} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
            <InitialsAvatar initials={s.initials} size="sm" muted />
            <div className="min-w-0 flex-1">
              <PersonName truncate className="block">{s.name}</PersonName>
              <div className="truncate text-label text-muted-foreground">
                {s.role}
                {s.required ? "" : " · optional"}
              </div>
            </div>
            <Badge variant="outline" tone={p.tone}>
              <p.icon /> {p.label}
            </Badge>
          </div>
        );
      })}
    </div>
  );
}

// ── context rail ────────────────────────────────────────────────────────────────

function RosterRail({ change }: { change: IepChange }) {
  return (
    <section>
      <SectionLabel className="mb-2">Reviewers · §300.321 team</SectionLabel>
      {change.signers.length ? (
        <ul className="space-y-2">
          {change.signers.map((s) => {
            const p = POSTURE[s.posture];
            return (
              <li key={s.name} className="flex items-center gap-2">
                <InitialsAvatar initials={s.initials} size="xs" muted />
                <div className="min-w-0 flex-1 leading-tight">
                  <PersonName truncate className="block text-label">{s.name}</PersonName>
                  <div className="truncate text-micro text-muted-foreground">
                    {s.role}
                    {s.required ? "" : " · optional"}
                  </div>
                </div>
                <p.icon
                  className={cn("size-4 shrink-0", RAIL_ICON[p.tone])}
                  strokeWidth={2}
                  aria-label={p.label}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-label text-muted-foreground">Not sent for signatures yet (draft).</p>
      )}
    </section>
  );
}

const RAIL_ICON: Record<string, string> = {
  ok: "text-status-ok-fg",
  warning: "text-status-warning-fg",
  overdue: "text-status-overdue-fg",
  neutral: "text-muted-foreground",
  info: "text-status-info-fg",
};

function ContextRail({ change }: { change: IepChange }) {
  return (
    <>
      <section className="border-t border-border pt-4">
        <SectionLabel className="mb-2">Labels</SectionLabel>
        <div className="flex flex-wrap gap-1.5">
          {change.labels.map((l) => (
            <Badge key={l} variant="secondary" className="font-normal">{l}</Badge>
          ))}
        </div>
      </section>

      <section className="border-t border-border pt-4">
        <SectionLabel className="mb-2">Properties</SectionLabel>
        <ul className="space-y-1.5 text-label text-muted-foreground">
          <li className="flex items-center gap-2">
            <GraduationCap className="size-4 shrink-0" strokeWidth={1.75} /> {change.grade}
          </li>
          <li className="flex items-center gap-2">
            <School className="size-4 shrink-0" strokeWidth={1.75} /> {change.school}
          </li>
          {change.due !== "—" ? (
            <li className="flex items-center gap-2">
              <DeadlinePill variant="inline" label="Meeting / due" due={change.due} />
            </li>
          ) : null}
        </ul>
      </section>

      {change.linkedRequest ? (
        <section className="border-t border-border pt-4">
          <SectionLabel className="mb-2">Linked request</SectionLabel>
          <Link
            href="/requests"
            className="inline-flex items-start gap-1.5 text-label text-primary hover:underline"
          >
            <CircleDot className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            {change.linkedRequest.title}
          </Link>
        </section>
      ) : null}
    </>
  );
}
