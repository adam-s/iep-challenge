"use client";

/**
 * StudentJourney — vertical timeline of one student's IEP arc + the
 * per-event drawer that opens when you click a row.
 *
 * Iter 62 rewrite. Two things changed:
 *
 *   1. The vertical-rail timeline moved to the framework
 *      (Timeline primitive in @plugin/ui, iter 61). This file maps
 *      JourneyFact → TimelineEvent and renders <Timeline />.
 *
 *   2. The DRAWER BODY is restructured around the four-question
 *      editorial framework from .claude/reference/composition.md:
 *
 *        WHO — who was involved (collapses Attendance + People
 *               into one section; sub-timeline is the people list,
 *               with per-person status timestamp built in)
 *        WHAT THE TEAM DECIDED — decisions feed, with author
 *               de-duplicated to the section header when there's
 *               only one author
 *        WHAT'S DOCUMENTED — PWN / consent / safeguards
 *        WHAT'S NEXT — the immediate next gate (callout)
 *
 *      Each section uses the framework primitives (PersonRow,
 *      ItemRow, SectionHeader, SummaryStat, SectionStack) instead of
 *      hand-rolled markup. No section repeats a fact another
 *      section already showed.
 *
 *      Activity log (the full audit feed) is demoted to a
 *      disclosure expander — it's a receipt, not a primary read.
 */

import { useState, type ReactNode } from "react";
import {
  CalendarDays,
  CircleDot,
  FileCheck2,
  FileSignature,
  Flag,
  Gavel,
  PenLine,
} from "lucide-react";
import type { ComponentType } from "react";
import {
  Body,
  Callout,
  Drawer,
  Eyebrow,
  ItemRow,
  Meta,
  PersonRow,
  SectionHeader,
  SectionStack,
  SummaryStat,
  Timeline,
  type TimelineEvent,
} from "@plugin/ui";
import {
  eventsFromFacts,
  type JourneyCategory,
  type JourneyEvent,
  type JourneyFact,
  type JourneyStatus,
} from "../journey.js";
import type {
  EventDetail,
  DetailDecision,
  DetailPaperwork,
  DetailActivity,
  SubTimeline,
  SubTimelineActor,
} from "../eventDetail.js";

export type { JourneyStatus, JourneyCategory, JourneyEvent };

export interface StudentJourneyProps {
  readonly facts: readonly JourneyFact[];
  readonly details?: ReadonlyMap<string, EventDetail>;
  readonly asOf?: Date;
  readonly emptyLabel?: string;
}

type IconComp = ComponentType<{ size?: number; strokeWidth?: number }>;

function iconFor(category: JourneyCategory | undefined): IconComp {
  switch (category) {
    case "notice":
      return FileCheck2;
    case "decision":
      return PenLine;
    case "consent":
      return FileSignature;
    case "ceremony":
      return Gavel;
    case "finalized":
      return Flag;
    case "meeting":
      return CalendarDays;
    default:
      return CircleDot;
  }
}

function categoryLabel(category: JourneyCategory | undefined): string {
  switch (category) {
    case "notice":
      return "Notice";
    case "decision":
      return "Decision";
    case "consent":
      return "Consent";
    case "ceremony":
      return "Signature ceremony";
    case "finalized":
      return "Finalized";
    case "meeting":
      return "Meeting";
    default:
      return "Event";
  }
}

function statusLabel(status: JourneyStatus): string {
  switch (status) {
    case "complete":
      return "Complete";
    case "current":
      return "Next step";
    case "upcoming":
      return "Upcoming";
    case "overdue":
      return "Overdue";
  }
}

function formatDate(iso: string | null): string {
  if (iso === null) return "—";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  return new Date(t).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function toTimelineEvent(ev: JourneyEvent): TimelineEvent {
  return {
    id: ev.id,
    at: ev.at,
    label: ev.label,
    status: ev.status,
    ...(ev.detail !== undefined ? { detail: ev.detail } : {}),
    icon: iconFor(ev.category),
  };
}

// ── Main composer ───────────────────────────────────────────────────

export function StudentJourney(props: StudentJourneyProps): ReactNode {
  const asOf = props.asOf ?? new Date();
  const events = eventsFromFacts(props.facts, asOf);
  const [openId, setOpenId] = useState<string | null>(null);
  const openEvent = events.find((e) => e.id === openId) ?? null;

  return (
    <>
      <Timeline
        events={events.map(toTimelineEvent)}
        asOf={asOf}
        emptyLabel={props.emptyLabel ?? "No journey events yet."}
        onEventClick={(tev) => setOpenId(tev.id)}
      />
      <JourneyEventDrawer
        event={openEvent}
        detail={openEvent !== null ? props.details?.get(openEvent.id) : undefined}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

// ── Drawer ──────────────────────────────────────────────────────────

interface JourneyEventDrawerProps {
  readonly event: JourneyEvent | null;
  readonly detail?: EventDetail | undefined;
  readonly onClose: () => void;
}

function JourneyEventDrawer(props: JourneyEventDrawerProps): ReactNode {
  const { event, detail } = props;
  return (
    <Drawer
      open={event !== null}
      onClose={props.onClose}
      ariaLabel={event?.label ?? "Event detail"}
      testId="journey-event"
      {...(event !== null ? { header: <DrawerHeader event={event} /> } : {})}
      {...(event !== null && event.href !== undefined
        ? {
            footer: (
              <a
                href={event.href}
                data-journey-drawer-cta
                className="inline-flex w-full items-center justify-center rounded-md bg-accent px-3 py-2 text-body font-medium text-surface transition-colors hover:bg-accent-strong"
              >
                Open meeting →
              </a>
            ),
          }
        : {})}
    >
      {event !== null && <DrawerBody event={event} detail={detail} />}
    </Drawer>
  );
}

// ── Header ──────────────────────────────────────────────────────────

// Status-driven palette for the drawer header icon + pill. Kept
// inline (rather than as Tailwind classes) because the value is
// resolved per-event from a state machine — three independent
// variants on bg/border/color. Inline `var(--ui-…)` references are
// allowed by the boundary test.
const HEADER_ICON_STYLE: Record<
  JourneyStatus,
  { background: string; border: string; color: string }
> = {
  complete: {
    background: "var(--ui-accent)",
    border: "none",
    color: "var(--ui-surface)",
  },
  current: {
    background: "var(--ui-surface)",
    border: "2px solid var(--ui-accent)",
    color: "var(--ui-accent)",
  },
  overdue: {
    background: "var(--ui-surface)",
    border: "2px solid var(--ui-danger)",
    color: "var(--ui-danger)",
  },
  upcoming: {
    background: "var(--ui-surface)",
    border: "2px solid var(--ui-accent)",
    color: "var(--ui-accent)",
  },
};

const STATUS_PILL_CLASS: Record<JourneyStatus, string> = {
  overdue: "bg-danger-soft text-danger",
  current: "bg-accent-soft text-accent",
  complete: "bg-canvas-soft-2 text-muted",
  upcoming: "bg-canvas-soft-2 text-muted",
};

function DrawerHeader({ event }: { event: JourneyEvent }): ReactNode {
  const Icon = iconFor(event.category);
  const relative = event.relative;
  return (
    <div className="flex min-w-0 flex-1 items-start gap-3">
      <span
        aria-hidden
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        style={HEADER_ICON_STYLE[event.status]}
      >
        <Icon size={18} strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Eyebrow
            tone="muted"
            className={`inline-flex items-center rounded-full px-2 py-0.5 ${STATUS_PILL_CLASS[event.status]}`}
          >
            {statusLabel(event.status)}
          </Eyebrow>
          <Eyebrow tone="muted">{categoryLabel(event.category)}</Eyebrow>
        </div>
        <h2 className="mt-1 text-title font-semibold leading-tight text-ink">
          {event.label}
        </h2>
        <Meta as="div" className="mt-1 tabular-nums">
          {formatDate(event.at)}
          {relative !== null ? ` · ${relative}` : ""}
        </Meta>
      </div>
    </div>
  );
}

// ── Body (the editorial four-question structure) ────────────────────

function DrawerBody({
  event,
  detail,
}: {
  event: JourneyEvent;
  detail: EventDetail | undefined;
}): ReactNode {
  // Decide which "Who" rendering applies. Sub-timeline (Signatures /
  // Attendance) IS the people list with built-in per-actor status —
  // when it's present, we don't ALSO render a People section that
  // repeats the same names without timestamps. Editorial rule:
  // each fact once.
  const peopleSection: ReactNode = (() => {
    if (detail?.subTimeline !== undefined) {
      return <WhoSubTimeline sub={detail.subTimeline} />;
    }
    if (detail?.people !== undefined && detail.people.length > 0) {
      return <WhoPlain people={detail.people} />;
    }
    return null;
  })();

  // Single-author de-duplication for decisions: when all decisions
  // share an author, the author moves to the section header
  // ("3 decisions, all recorded by Casey Liu") and the individual
  // cards drop the author chip. Reduces redundancy + reveals when
  // multiple authors actually contributed.
  const decisionAuthors = new Set(
    (detail?.decisions ?? []).map((d) => d.authorDisplayName),
  );
  const singleAuthor =
    decisionAuthors.size === 1 && (detail?.decisions?.length ?? 0) > 0
      ? Array.from(decisionAuthors)[0]
      : undefined;

  return (
    <SectionStack level="section">
      {/* What this step is (the lede + status callout) */}
      <DrawerLede event={event} />

      {/* WHO — present when the step has involved actors */}
      {peopleSection}

      {/* WHAT THE TEAM DECIDED */}
      {detail?.decisions !== undefined && detail.decisions.length > 0 && (
        <DecisionsBlock
          decisions={detail.decisions}
          singleAuthor={singleAuthor}
        />
      )}

      {/* WHAT'S DOCUMENTED */}
      {detail?.paperwork !== undefined && detail.paperwork.length > 0 && (
        <PaperworkBlock paperwork={detail.paperwork} />
      )}

      {/* Activity log — demoted to a disclosure: it's a receipt,
          not a primary read. */}
      {detail?.activity !== undefined && detail.activity.length > 0 && (
        <ActivityDisclosure activity={detail.activity} />
      )}
    </SectionStack>
  );
}

function DrawerLede({ event }: { event: JourneyEvent }): ReactNode {
  return (
    <SectionStack level="tight">
      {event.detail !== undefined && (
        <Body as="p" className="leading-relaxed">
          {event.detail}
        </Body>
      )}
      {event.status === "overdue" && (
        <Callout tone="danger">
          This step's expected date has passed. Open the meeting to
          advance it.
        </Callout>
      )}
      {event.status === "current" && (
        <Callout tone="accent">
          This is the next step for the team. Open the meeting to
          take action.
        </Callout>
      )}
    </SectionStack>
  );
}

// ── WHO sections ────────────────────────────────────────────────────

function WhoSubTimeline({ sub }: { sub: SubTimeline }): ReactNode {
  const completed = sub.actors.filter((a) => a.status === "complete").length;
  const total = sub.actors.length;
  // Translate the section label into the question that applies:
  // "Signatures" → "Who has signed", "Attendance" → "Who attended".
  const heading = sub.label === "Attendance" ? "Who attended" : "Who's signed";
  const valueTone =
    sub.label === "Attendance"
      ? completed === total
        ? "neutral"
        : "warn"
      : completed === total
        ? "neutral"
        : "accent";
  return (
    <SectionStack level="related">
      <SectionHeader label={heading} />
      <SummaryStat
        label={sub.label}
        value={`${String(completed)} of ${String(total)}`}
        tone={valueTone}
      />
      <SectionStack level="tight" as="ol">
        {sub.actors.map((a) => (
          <SubTimelinePersonRow key={a.personaId} actor={a} />
        ))}
      </SectionStack>
    </SectionStack>
  );
}

// Per-actor dot palette. Three-way state on a single visual axis
// (ring color + fill); inline `var(--ui-…)` references allowed.
const ACTOR_DOT_STYLE: Record<
  SubTimelineActor["status"],
  { border: string; background: string }
> = {
  complete: {
    border: "1.5px solid var(--ui-accent)",
    background: "var(--ui-accent)",
  },
  declined: {
    border: "1.5px solid var(--ui-danger)",
    background: "var(--ui-danger)",
  },
  pending: {
    border: "1.5px solid var(--ui-hairline)",
    background: "var(--ui-surface)",
  },
};

const ACTOR_TRAILING_CLASS: Record<SubTimelineActor["status"], string> = {
  complete: "text-muted",
  declined: "text-danger",
  pending: "text-subtle",
};

function SubTimelinePersonRow({
  actor,
}: {
  actor: SubTimelineActor;
}): ReactNode {
  const trailingLabel =
    actor.status === "complete"
      ? formatDate(actor.at)
      : actor.status === "declined"
        ? "Declined"
        : "Pending";
  return (
    <PersonRow
      as="li"
      variant="card"
      density="compact"
      person={{
        id: actor.personaId,
        displayName: actor.displayName,
        role: actor.role,
      }}
      leading={
        <span
          aria-hidden
          className="inline-flex h-4 w-4 items-center justify-center rounded-full"
          style={ACTOR_DOT_STYLE[actor.status]}
        />
      }
      trailing={
        <span
          className={`text-label tabular-nums ${ACTOR_TRAILING_CLASS[actor.status]}`}
        >
          {trailingLabel}
        </span>
      }
    />
  );
}

function WhoPlain({
  people,
}: {
  people: readonly { personaId: string; displayName: string; role: string | null }[];
}): ReactNode {
  return (
    <SectionStack level="related">
      <SectionHeader label="Who's involved" count={people.length} />
      <SectionStack level="tight" as="ul">
        {people.map((p) => (
          <PersonRow
            key={p.personaId}
            as="li"
            density="compact"
            person={{
              id: p.personaId,
              displayName: p.displayName,
              role: p.role,
            }}
          />
        ))}
      </SectionStack>
    </SectionStack>
  );
}

// ── WHAT THE TEAM DECIDED ───────────────────────────────────────────

function DecisionsBlock({
  decisions,
  singleAuthor,
}: {
  decisions: readonly DetailDecision[];
  singleAuthor: string | undefined;
}): ReactNode {
  const valueText =
    singleAuthor !== undefined
      ? `${String(decisions.length)} by ${singleAuthor}`
      : `${String(decisions.length)} recorded`;
  return (
    <SectionStack level="related">
      <SectionHeader label="What the team decided" />
      <SummaryStat label="Decisions" value={valueText} />
      <SectionStack level="related" as="ul">
        {decisions.map((d) => (
          <DecisionRow
            key={d.id}
            decision={d}
            showAuthor={singleAuthor === undefined}
          />
        ))}
      </SectionStack>
    </SectionStack>
  );
}

function DecisionRow({
  decision,
  showAuthor,
}: {
  decision: DetailDecision;
  showAuthor: boolean;
}): ReactNode {
  return (
    <ItemRow
      as="li"
      variant="card"
      density="comfortable"
      testId={`decision-${decision.id}`}
      primary={
        <span className="flex items-center gap-2">
          {decision.topic !== null && (
            <Eyebrow className="rounded-full bg-canvas-soft-2 px-2 py-0.5">
              {decision.topic}
            </Eyebrow>
          )}
          {showAuthor && (
            <span className="text-muted">
              {decision.authorDisplayName}
            </span>
          )}
        </span>
      }
      trailing={
        <span className="text-label tabular-nums text-subtle">
          {formatDate(decision.at)}
        </span>
      }
      body={
        <Body as="p" className="leading-relaxed">
          {decision.body}
        </Body>
      }
    />
  );
}

// ── WHAT'S DOCUMENTED ───────────────────────────────────────────────

function PaperworkBlock({
  paperwork,
}: {
  paperwork: readonly DetailPaperwork[];
}): ReactNode {
  return (
    <SectionStack level="related">
      <SectionHeader label="What's documented" count={paperwork.length} />
      <SectionStack level="tight" as="ul">
        {paperwork.map((p) => (
          <ItemRow
            key={p.id}
            as="li"
            variant="card"
            density="comfortable"
            testId={`paperwork-${p.id}`}
            {...(p.href !== undefined ? { href: p.href } : {})}
            primary={p.label}
            secondary={
              <span className="tabular-nums">
                {formatDate(p.at)}
                {p.status !== null ? ` · ${p.status}` : ""}
              </span>
            }
            trailing={
              p.href !== undefined ? (
                <span className="text-label text-accent">Open →</span>
              ) : undefined
            }
          />
        ))}
      </SectionStack>
    </SectionStack>
  );
}

// ── Activity (demoted to a disclosure) ──────────────────────────────

function ActivityDisclosure({
  activity,
}: {
  activity: readonly DetailActivity[];
}): ReactNode {
  return (
    <details data-drawer-activity className="group">
      <summary className="cursor-pointer">
        <Eyebrow>Full activity log ({activity.length})</Eyebrow>
      </summary>
      <ol className="mt-3 flex flex-col gap-2">
        {activity.map((a) => (
          <li
            key={a.id}
            data-activity={a.id}
            className="flex items-baseline justify-between gap-3 text-meta text-muted"
          >
            <span className="flex min-w-0 items-baseline gap-2">
              <span
                aria-hidden
                className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
              />
              <span className="text-ink">
                {a.action}
                {a.actorDisplayName !== null
                  ? ` · ${a.actorDisplayName}`
                  : ""}
              </span>
            </span>
            <span className="shrink-0 tabular-nums text-subtle">
              {formatDate(a.at)}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
