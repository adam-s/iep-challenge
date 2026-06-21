"use client";

/**
 * IepCaseView — IEP case detail composed on @plugin/ui DetailWorkspace
 * (iter 79a — extraction of the iter-78b CasePage).
 *
 * The DetailWorkspace primitive holds the generic Salesforce chrome
 * (record-tabs / title bar / stages / inner tabs / 3-column body).
 * This component supplies the IEP-case-specific pieces:
 *
 *   - left  → CollapsibleCards for Student detail, Family, IEP team,
 *             Statutory clock (populated from CaseData)
 *   - center → ActivityCard list for the Feed tab, placeholder for the rest
 *   - right → Milestones + Knowledge widgets (stubbed)
 */
import { useState, type ReactNode } from "react";
import {
  ActivityCard,
  Avatar,
  Badge,
  Button,
  CollapsibleCard,
  DetailWorkspace,
  Drawer,
  EmptyState,
  Eyebrow,
  FieldList,
  Meta,
  TextArea,
  WidgetCard,
  type ActivityCardTone,
  type BadgeTone,
  type FieldListItem,
  type InnerTabsTab,
  type Stage,
  type StageStatus,
  type ViewsTabsTab,
} from "@plugin/ui";
import { AssignmentAddForm } from "./AssignmentAddForm.js";
import { ProposeMeetingForm } from "./ProposeMeetingForm.js";

// UX3: the lifecycle stepper used to ship 9 stages, but
// `computeStage` could only derive 5 (referral, eval_consent,
// evaluation, drafting, active). The four phantom stages —
// "eligibility", "meeting", "implementation", "annual_review" —
// were rendered as future steps that the derivation never
// actually advanced into, so the stepper disagreed with the
// state chart on the same page. Each one needs a domain object
// the data layer doesn't yet model (G2 eligibility, G6 services,
// G5 annual-review meta-state) — when those tranches land, the
// stepper expands again.
//
// Today's honest sequence is the six phases the derivation can
// distinguish from existing data (relationships + meeting rows).
// "meeting" is added: a student has a pending meeting (proposed
// / notice_pending / in_meeting) but none finalized yet.
export type StageId =
  | "referral"
  | "eval_consent"
  | "evaluation"
  | "drafting"
  | "meeting"
  | "active";

export const STAGE_SEQUENCE: ReadonlyArray<{
  readonly id: StageId;
  readonly label: string;
}> = [
  { id: "referral", label: "Referral" },
  { id: "eval_consent", label: "Eval consent" },
  { id: "evaluation", label: "Evaluation" },
  { id: "drafting", label: "Drafting IEP" },
  { id: "meeting", label: "IEP meeting" },
  { id: "active", label: "Active IEP" },
];

/**
 * Per-student feed post shape consumed by IepCaseView's
 * Feed + Timeline tab bodies. Carries the BADGE-case kind
 * label resolved upstream by StudentDetailPage's
 * `adaptStoredPost` (or by `buildFeedPosts` in the legacy
 * fallback path).
 */
export interface FeedPost {
  readonly id: string;
  readonly authorName: string;
  readonly authorRole?: string;
  /** ISO timestamp. */
  readonly at: string;
  /** Uppercase kind label — "MEETING", "DECISION", "PWN". */
  readonly badge?: string;
  /** Optional visual tone for the kind chip. */
  readonly tone?: ActivityCardTone;
  /** Eyebrow line above the body. */
  readonly summary?: string;
  /** Body content. */
  readonly body: ReactNode;
  /** Optional statute / regulation chips. */
  readonly citations?: readonly string[];
  /** Optional drill-link target. */
  readonly drillRoute?: string;
}

export interface CaseData {
  readonly student: {
    readonly id: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly dateOfBirth: string;
    readonly grade: string | null;
    readonly homeLanguage: string;
  };
  readonly stage: StageId;
  readonly caseManager: { id: string; name: string } | null;
  readonly teacher: { id: string; name: string } | null;
  readonly studentPersona: { id: string; name: string } | null;
  readonly guardians: ReadonlyArray<{ id: string; name: string }>;
  readonly posts: readonly FeedPost[];
  readonly openTabs: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly href: string;
    readonly active: boolean;
  }>;
  readonly activeTab: string;
  readonly meetingsCount: number;
  readonly finalizedCount: number;
  /**
   * Candidate pools for the inline AssignmentAddForm in the IEP-team
   * card. Server pre-filters by directory.kind so the form trusts the
   * shape without re-validating client-side. Empty arrays render a
   * "no candidates available" hint instead of the picker.
   */
  readonly assignmentCandidates: {
    readonly caseManagers: ReadonlyArray<{
      readonly id: string;
      readonly displayName: string;
      readonly kind: string;
    }>;
    readonly teachers: ReadonlyArray<{
      readonly id: string;
      readonly displayName: string;
      readonly kind: string;
    }>;
    readonly studentPersonas: ReadonlyArray<{
      readonly id: string;
      readonly displayName: string;
      readonly kind: string;
    }>;
  };
  /**
   * Current persona id, recorded as the meeting organizer when this
   * user proposes a new meeting via ProposeMeetingForm. Undefined
   * when the page is rendered without an active persona (shouldn't
   * happen in normal flow but typed defensively).
   */
  readonly currentPersonaId?: string;
  /**
   * Persona-shape flags. The Person-360 view is shared between
   * staff (who can manage the team + schedule + draft notice) and
   * family (who can only read + take parent-only actions like
   * acknowledging consent). The flags gate the "drive forward"
   * affordances: Quick Actions in the title bar, AssignmentAddForm
   * for unassigned team slots, the Mark-stage-complete button.
   *
   * Family personas still see the full record — student detail,
   * activity feed, IEP team roster — just without the staff-only
   * controls.
   */
  readonly canManageCase: boolean;
  readonly isFamily: boolean;
  /**
   * Derived "what needs to happen next" entries pulled from the
   * state chart's active rows. Replaces the stub Milestones widget
   * with surface-level honesty: a single source of truth (the state
   * tree) drives both the inline chart AND the right-rail roll-up,
   * so we never tell the viewer about a deadline that doesn't exist
   * on the chart. Empty array → "No pending actions" copy.
   */
  readonly milestones: readonly MilestoneEntry[];
}

export interface MilestoneEntry {
  readonly id: string;
  /** What needs to happen — e.g. "Acknowledge safeguards". */
  readonly label: string;
  /** Who must act — "You", "Parent", "Case manager", a role name. */
  readonly actor: string;
  /**
   * Optional deadline detail — "5 days left", "in 60 days". When
   * present, tone determines the dot color: "warn" for soon, "ok"
   * otherwise.
   */
  readonly deadline?: { readonly text: string; readonly tone: "warn" | "ok" };
}

type ComposerMode = "email" | "log_call" | "internal_post";

const INNER_TAB_DEFS: ReadonlyArray<{
  readonly id: string;
  readonly label: string;
  readonly count?: number;
}> = [
  { id: "feed", label: "Feed" },
  { id: "timeline", label: "Timeline" },
  { id: "goals", label: "Goals" },
  { id: "documents", label: "Documents" },
  { id: "related", label: "Related" },
];

export function IepCaseView(props: {
  data: CaseData;
  /**
   * Optional content rendered at the TOP of the center pane,
   * before the active tab body. Used by /students/:id to inject the
   * meeting state timeline as the at-a-glance overview — case
   * worker scans 20 students/day and needs "where are we" answered
   * in the first second on each record.
   */
  centerTop?: ReactNode;
}): ReactNode {
  const { data } = props;
  const [composerMode, setComposerMode] = useState<ComposerMode>(
    "internal_post",
  );
  // M1 (Journey A): controls the Schedule-meeting drawer that wraps
  // ProposeMeetingForm. The title-bar button toggles this; the form's
  // onSuccess closes it (and router.refresh in the form re-fetches
  // the case page so the new meeting surfaces in posts/activity).
  const [scheduleMeetingOpen, setScheduleMeetingOpen] = useState(false);
  const fullName = `${data.student.firstName} ${data.student.lastName}`;
  const age = computeAgeYears(data.student.dateOfBirth);

  // Stages derived from the active stage's position in the sequence.
  const activeIdx = STAGE_SEQUENCE.findIndex((s) => s.id === data.stage);
  const stages: Stage[] = STAGE_SEQUENCE.map((s, i): Stage => {
    const status: StageStatus =
      i < activeIdx ? "complete" : i === activeIdx ? "active" : "upcoming";
    return { id: s.id, label: s.label, status };
  });

  const studentDetailItems: FieldListItem[] = [
    {
      label: "Student ID",
      value: (
        <code className="text-label">{data.student.id}</code>
      ),
    },
    {
      label: "Date of birth",
      value: `${data.student.dateOfBirth} · ${String(age)} years`,
    },
    {
      label: "Grade",
      value:
        data.student.grade !== null ? `Grade ${data.student.grade}` : null,
    },
    { label: "Home language", value: data.student.homeLanguage },
  ];

  const teamItems: FieldListItem[] = [
    {
      label: "Case manager",
      value:
        data.caseManager !== null ? data.caseManager.name : (
          <span className="text-subtle">— unassigned</span>
        ),
    },
    {
      label: "Sped / gen-ed teacher",
      value:
        data.teacher !== null ? data.teacher.name : (
          <span className="text-subtle">— unassigned</span>
        ),
    },
    {
      label: "Student persona",
      value:
        data.studentPersona !== null ? data.studentPersona.name : (
          <span className="text-subtle">— not linked</span>
        ),
    },
  ];

  const guardianItems: FieldListItem[] =
    data.guardians.length === 0
      ? [
          {
            label: "Guardians",
            value: (
              <span className="text-subtle">none on file</span>
            ),
          },
        ]
      : data.guardians.map((g) => ({
          label: g.id === data.guardians[0]?.id ? "Primary" : "Guardian",
          value: g.name,
        }));


  const caseTone: BadgeTone =
    data.caseManager === null
      ? "danger"
      : data.teacher === null
        ? "warn"
        : "success";
  const caseLabel =
    data.caseManager === null
      ? "Missing case manager"
      : data.teacher === null
        ? "Missing teacher"
        : "Team complete";

  const recordTabs: ViewsTabsTab[] = data.openTabs.map((t) => ({
    id: t.id,
    label: t.label,
    href: t.href,
    active: t.active,
    closable: true,
  }));

  const innerTabs: InnerTabsTab[] = INNER_TAB_DEFS.map((t) => ({
    id: t.id,
    label: t.label,
    ...(t.count !== undefined ? { count: t.count } : {}),
    href: `/students/${data.student.id}?tab=${t.id}`,
  }));

  const workspace = (
    <DetailWorkspace
      recordTabs={{
        recordKindLabel: "Cases",
        tabs: recordTabs,
      }}
      titleBar={{
        icon: "📋",
        title: fullName,
        meta: (
          <>
            <span>
              {data.isFamily
                ? data.student.grade !== null
                  ? `Grade ${data.student.grade} · ${data.student.homeLanguage}`
                  : `${data.student.homeLanguage}`
                : `IEP case · Student ${data.student.id} · ${
                    data.student.grade !== null
                      ? `Grade ${data.student.grade}`
                      : "No grade"
                  } · ${data.student.homeLanguage}`}
            </span>
            <Badge tone={caseTone} appearance="subtle" size="md">
              {caseLabel}
            </Badge>
          </>
        ),
        actions: data.canManageCase ? (
          <>
            <Button variant="outline" size="sm">
              + Follow
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setScheduleMeetingOpen(true)}
            >
              Schedule meeting
            </Button>
            <Button variant="solid" size="sm">
              Send PWN
            </Button>
          </>
        ) : undefined,
      }}
      stages={{
        stages,
        ...(data.canManageCase && activeIdx < STAGE_SEQUENCE.length - 1
          ? {
              cta: (
                <Button variant="subtle" size="sm">
                  Mark stage complete
                </Button>
              ),
            }
          : {}),
      }}
      innerTabs={{
        tabs: innerTabs,
        activeId: data.activeTab,
      }}
      left={
        <>
          <CollapsibleCard
            title="Student detail"
            defaultOpen
            icon={<IconBox />}
            headerRight={<Avatar name={fullName} size="sm" />}
          >
            <FieldList items={studentDetailItems} density="compact" />
          </CollapsibleCard>
          <CollapsibleCard
            title="Family"
            defaultOpen
            icon={<IconUsers />}
            headerRight={
              <Badge tone="neutral" appearance="subtle" size="xs">
                {String(data.guardians.length)}
              </Badge>
            }
          >
            <FieldList items={guardianItems} density="compact" />
          </CollapsibleCard>
          <CollapsibleCard
            title="IEP team"
            defaultOpen
            icon={<IconShield />}
          >
            <FieldList items={teamItems} density="compact" />
            {data.canManageCase && data.caseManager === null && (
              <div className="mt-3">
                <Eyebrow as="p">Assign case manager</Eyebrow>
                <AssignmentAddForm
                  kind="case_manager"
                  studentId={data.student.id}
                  addLabel="Assign"
                  candidates={data.assignmentCandidates.caseManagers}
                />
              </div>
            )}
            {data.canManageCase && data.teacher === null && (
              <div className="mt-3">
                <Eyebrow as="p">Assign teacher</Eyebrow>
                <AssignmentAddForm
                  kind="teacher"
                  studentId={data.student.id}
                  addLabel="Assign"
                  candidates={data.assignmentCandidates.teachers}
                />
              </div>
            )}
            {data.canManageCase &&
              data.studentPersona === null &&
              data.assignmentCandidates.studentPersonas.length > 0 && (
                <div className="mt-3">
                  <Eyebrow as="p">Link student persona</Eyebrow>
                  <AssignmentAddForm
                    kind="student_persona"
                    studentId={data.student.id}
                    addLabel="Link"
                    candidates={data.assignmentCandidates.studentPersonas}
                  />
                </div>
              )}
          </CollapsibleCard>
        </>
      }
      center={
        <div className="flex flex-col gap-4">
          {props.centerTop}
          {data.activeTab === "feed" ? (
            <FeedTabBody
              posts={data.posts}
              composerMode={composerMode}
              onComposerModeChange={setComposerMode}
            />
          ) : data.activeTab === "timeline" ? (
            <TimelineTabBody posts={data.posts} />
          ) : data.activeTab === "related" ? (
            <RelatedTabBody data={data} />
          ) : data.activeTab === "goals" ? (
            <GoalsTabBody />
          ) : data.activeTab === "documents" ? (
            <DocumentsTabBody />
          ) : (
            <PlaceholderTab name={data.activeTab} />
          )}
        </div>
      }
      right={
        <>
          <WidgetCard
            title="What's next"
            icon={<IconFlag />}
            subtitle={
              data.milestones.length === 0
                ? "No pending actions on the current meeting"
                : `${String(data.milestones.length)} pending · derived from the state chart`
            }
          >
            <MilestoneList milestones={data.milestones} />
          </WidgetCard>
          <WidgetCard
            title="Knowledge"
            icon={<IconBook />}
            subtitle="34 CFR §300 · sorted by relevance"
          >
            <KnowledgeList />
          </WidgetCard>
        </>
      }
    />
  );

  return (
    <>
      {workspace}
      <Drawer
        open={scheduleMeetingOpen}
        onClose={() => setScheduleMeetingOpen(false)}
        ariaLabel="Schedule meeting"
        width="lg"
        header={
          <div>
            <div className="text-title font-semibold text-ink">
              Schedule meeting for {data.student.firstName}{" "}
              {data.student.lastName}
            </div>
            <div className="mt-0.5 text-meta text-muted">
              Federal IDEA (§300.321) requires at minimum a parent, a
              special-ed teacher, and an LEA representative. Add more as
              the case calls for it.
            </div>
          </div>
        }
      >
        <ProposeMeetingForm
          studentId={data.student.id}
          {...(data.currentPersonaId !== undefined
            ? { organizerPersonId: data.currentPersonaId }
            : {})}
          onSuccess={() => setScheduleMeetingOpen(false)}
        />
      </Drawer>
    </>
  );
}

/* ── tab bodies + composer ────────────────────────────────── */

const FEED_DEFAULT_LIMIT = 5;

function FeedTabBody(props: {
  posts: readonly FeedPost[];
  composerMode: ComposerMode;
  onComposerModeChange: (m: ComposerMode) => void;
}): ReactNode {
  const [showAll, setShowAll] = useState(false);
  const total = props.posts.length;
  const overflow = total > FEED_DEFAULT_LIMIT && !showAll;
  const shown = overflow
    ? props.posts.slice(0, FEED_DEFAULT_LIMIT)
    : props.posts;

  return (
    <div className="flex flex-col gap-3">
      <div
        className="border"
        style={{
          background: "var(--ui-surface)",
          borderRadius: "var(--ui-radius-md)",
          borderColor: "var(--ui-hairline)",
        }}
        data-activity-composer
      >
        <Composer
          mode={props.composerMode}
          onModeChange={props.onComposerModeChange}
        />
      </div>
      <div className="flex items-center justify-between w-full">
        <Meta tone="muted" className="font-medium">
          {overflow
            ? `Latest ${String(FEED_DEFAULT_LIMIT)} of ${String(total)}`
            : "All updates · most recent"}
        </Meta>
        <span className="text-label text-subtle">
          {total} posts
        </span>
      </div>
      {shown.length === 0 ? (
        <div
          className="flex items-center justify-center px-6 py-10 text-center"
          style={{
            color: "var(--ui-muted)",
            fontSize: "var(--ui-text-meta)",
          }}
        >
          No activity yet. The first decision, audit event, or consent
          will appear here.
        </div>
      ) : (
        <ol className="flex flex-col gap-2" data-activity-feed>
          {shown.map((p) => (
            <ActivityCard
              key={p.id}
              id={p.id}
              authorName={p.authorName}
              {...(p.authorRole !== undefined ? { authorRole: p.authorRole } : {})}
              at={p.at}
              {...(p.badge !== undefined ? { kind: p.badge } : {})}
              {...(p.tone !== undefined ? { tone: p.tone } : {})}
              {...(p.summary !== undefined ? { summary: p.summary } : {})}
              body={p.body}
              {...(p.citations !== undefined ? { citations: p.citations } : {})}
              {...(p.drillRoute !== undefined ? { drillRoute: p.drillRoute } : {})}
            />
          ))}
        </ol>
      )}
      {overflow && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="text-meta font-medium text-accent"
          >
            Show all {total} posts →
          </button>
        </div>
      )}
    </div>
  );
}

function Composer(props: {
  mode: ComposerMode;
  onModeChange: (m: ComposerMode) => void;
}): ReactNode {
  const tabs: ReadonlyArray<{ id: ComposerMode; label: string }> = [
    { id: "email", label: "Email" },
    { id: "log_call", label: "Log a call" },
    { id: "internal_post", label: "Internal post" },
  ];
  return (
    <div>
      <div className="flex items-center gap-1 border-b border-hairline-soft px-3 pt-2">
        {tabs.map((t) => {
          const isActive = t.id === props.mode;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => props.onModeChange(t.id)}
              className={`relative inline-flex items-center px-2 py-1.5 text-meta font-medium transition-colors ${isActive ? "text-ink" : "text-muted"}`}
            >
              {t.label}
              {isActive && (
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-accent"
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="p-3">
        <TextArea
          placeholder={
            props.mode === "email"
              ? "Compose an email to the family…"
              : props.mode === "log_call"
                ? "Log a call with the family (date, summary, follow-ups)…"
                : "Post an internal note to the IEP team…"
          }
          rows={3}
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-label text-subtle">
            @mention a team member · attach a file
          </span>
          <Button variant="solid" size="sm">
            {props.mode === "email"
              ? "Send email"
              : props.mode === "log_call"
                ? "Save call log"
                : "Post"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function MilestoneList(props: {
  milestones: readonly MilestoneEntry[];
}): ReactNode {
  if (props.milestones.length === 0) {
    return (
      <div className="text-meta text-muted">
        Nothing is waiting on anyone. The chart on the left will
        light up when a new action becomes due.
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {props.milestones.map((m) => (
        <li key={m.id} className="flex items-start gap-2">
          <span
            aria-hidden
            className={`mt-1 inline-block h-2 w-2 shrink-0 rounded-full ${m.deadline?.tone === "warn" ? "bg-warn-strong" : "bg-success-strong"}`}
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-meta font-medium text-ink">
              {m.label}
            </div>
            <div className="truncate text-label text-muted">
              {m.actor}
              {m.deadline !== undefined ? ` · ${m.deadline.text}` : ""}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function KnowledgeList(): ReactNode {
  const items = [
    {
      title: "Prior Written Notice requirements (§300.503)",
      meta: "Published · Reference",
      kind: "Reference",
    },
    {
      title: "Parental consent for initial evaluation (§300.300)",
      meta: "Published · How to Guide",
      kind: "How-to",
    },
    {
      title: "Statute of limitations for due-process complaints",
      meta: "Published · Reference",
      kind: "Reference",
    },
  ];
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((item) => (
        <li
          key={item.title}
          className="border-b border-hairline-soft pb-2 last:border-0 last:pb-0"
        >
          <a
            href="#"
            className="block text-meta font-medium text-accent-strong"
          >
            {item.title}
          </a>
          <div className="mt-0.5 text-label text-muted">{item.meta}</div>
        </li>
      ))}
    </ul>
  );
}

function PlaceholderTab({ name }: { name: string }): ReactNode {
  const friendlyName = name.charAt(0).toUpperCase() + name.slice(1);
  return (
    <EmptyState
      title={`${friendlyName} will live here`}
      description="The data source for this tab hasn't shipped yet. Open the Feed tab to see the live activity stream for this student."
    />
  );
}

/* ── Timeline tab ─────────────────────────────────────────────
 *
 * Chronological rail of the same posts the Feed shows, rendered
 * one-per-row with the date as the column anchor — Outlook
 * activity-history pattern. No composer; this is the read-only
 * "what happened, in order" view.
 */
function TimelineTabBody({
  posts,
}: {
  posts: readonly FeedPost[];
}): ReactNode {
  if (posts.length === 0) {
    return (
      <EmptyState
        title="No timeline events yet"
        description="As decisions land, notices send, and consents are recorded, they'll appear here as a chronological rail. The Feed tab shows the same events with replies and composer."
      />
    );
  }
  // Posts come pre-sorted desc; the chronological rail wants asc
  // so the oldest event sits at the top.
  const ascending = [...posts].sort((a, b) => a.at.localeCompare(b.at));
  return (
    <ol className="flex flex-col">
      {ascending.map((p) => (
        <li
          key={p.id}
          className="flex gap-4 border-b py-3"
          style={{ borderColor: "var(--ui-hairline-soft)" }}
        >
          <div
            className="w-32 shrink-0 text-meta tabular-nums text-muted"
            title={p.at}
          >
            {new Date(p.at).toLocaleString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-meta font-semibold text-ink">
                {p.summary ?? p.badge ?? "Activity"}
              </span>
              {p.authorName !== undefined && (
                <span className="text-label text-muted">
                  · {p.authorName}
                </span>
              )}
            </div>
            {p.body !== undefined && p.body !== "" && (
              <div className="mt-1 text-meta text-ink-soft">{p.body}</div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ── Related tab ──────────────────────────────────────────────
 *
 * The people-graph around this student. Shows the same info as
 * the left-rail "IEP team" panel but with full names + role
 * framing + email-the-care-team affordance. Salesforce Health
 * Cloud "Related Contacts" pattern.
 */
function RelatedTabBody({ data }: { data: CaseData }): ReactNode {
  interface Row {
    readonly id: string;
    readonly name: string;
    readonly role: string;
  }
  const rows: Row[] = [];
  if (data.caseManager !== null) {
    rows.push({
      id: data.caseManager.id,
      name: data.caseManager.name,
      role: "Case manager",
    });
  }
  if (data.teacher !== null) {
    rows.push({
      id: data.teacher.id,
      name: data.teacher.name,
      role: "Sped / gen-ed teacher",
    });
  }
  if (data.studentPersona !== null) {
    rows.push({
      id: data.studentPersona.id,
      name: data.studentPersona.name,
      role: "Student self-advocate",
    });
  }
  for (const g of data.guardians) {
    rows.push({ id: g.id, name: g.name, role: "Family / guardian" });
  }
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No related people on this record yet"
        description="The IEP team — case manager, teachers, family, self-advocate — populates here once the student is assigned to a case manager and linked to their family in /admin/people."
      />
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => (
        <li
          key={`${r.id}:${r.role}`}
          className="flex items-center gap-3 rounded-md border bg-surface px-3 py-2"
          style={{ borderColor: "var(--ui-hairline)" }}
        >
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium text-ink">{r.name}</div>
            <div className="text-label text-muted">{r.role}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ── Goals tab ────────────────────────────────────────────────
 *
 * Future home for annual goals + present-levels + accommodations.
 * The data model hasn't shipped these as first-class entities yet
 * — they currently live inside decisions[] on the latest finalized
 * meeting under topics like "annual goal" and "accommodation".
 * Honest empty state until the schema gap closes.
 */
function GoalsTabBody(): ReactNode {
  return (
    <EmptyState
      title="Annual goals will live here"
      description="Once the team finalizes an IEP, this tab will show present levels, annual goals, accommodations, and services from the active plan. Today, those entries live as decisions on the meeting that produced them — see the Feed tab for the running record."
    />
  );
}

/* ── Documents tab ────────────────────────────────────────────
 *
 * Future home for the lifetime document register — PWNs, consent
 * records, signed IEPs, safeguards acks, evaluation reports.
 * Today every artifact is anchored to the meeting that produced
 * it; this register lifts them into one student-scoped view.
 */
function DocumentsTabBody(): ReactNode {
  return (
    <EmptyState
      title="Document register lands here"
      description="Every formal artifact in this student's record — Prior Written Notices, consent records, signed IEPs, procedural-safeguards acks, evaluation reports — will be listed here with the meeting that produced each one. Today the artifacts are anchored to their meeting; cross-meeting register is the next iteration."
    />
  );
}

/* ── tiny inline icons (lucide-style strokes) ─────────────── */

function IconBox(): ReactNode {
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2 4l5-2 5 2v6l-5 2-5-2V4z"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <path d="M2 4l5 2 5-2M7 6v6" stroke="currentColor" strokeWidth={1.5} />
    </svg>
  );
}
function IconUsers(): ReactNode {
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" fill="none" aria-hidden>
      <circle cx={5} cy={5} r={2} stroke="currentColor" strokeWidth={1.5} />
      <circle cx={10} cy={6} r={1.5} stroke="currentColor" strokeWidth={1.5} />
      <path
        d="M1.5 12c0-1.5 1.5-3 3.5-3s3.5 1.5 3.5 3M9 12c0-1 1-2 2-2s2 1 2 2"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </svg>
  );
}
function IconShield(): ReactNode {
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 1.5L2 3v4c0 3 2.5 5 5 5.5 2.5-.5 5-2.5 5-5.5V3L7 1.5z"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <path
        d="M5 7l1.5 1.5L9 6"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function IconFlag(): ReactNode {
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M3 13V2M3 2l7 1.5L8.5 6 11 9 3 8"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </svg>
  );
}
function IconBook(): ReactNode {
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2 2.5h4c1 0 2 .5 2 1.5v8c0-1-1-1.5-2-1.5H2v-8z"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <path
        d="M12 2.5H8c-1 0-2 .5-2 1.5v8c0-1 1-1.5 2-1.5h4v-8z"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </svg>
  );
}

function computeAgeYears(dob: string): number {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age;
}
