import { notFound } from "next/navigation";
import Link from "next/link";
import {
  AtSign,
  Check,
  CircleDot,
  GitCommitHorizontal,
  GitMerge,
  Paperclip,
  Smile,
  Tag as TagIcon,
} from "lucide-react";
import { Columns, Rail } from "@/components/layout";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Num } from "@/components/ui/num";
import { PersonName } from "@/components/ui/person-name";
import { RecordHeader } from "@/components/ui/record-header";
import { SectionLabel } from "@/components/ui/section";
import { StatCard } from "@/components/ui/stat-card";
import { Timestamp } from "@/components/ui/timestamp";
import { ViewTabs } from "@/components/ui/view-tabs";
import { cn } from "@/lib/utils";
import {
  CHECKS,
  PR_STATE,
  REVIEW,
  getPull,
  type PullRequest,
} from "@/lib/sample/pulls";

// Pull request conversation — the generic GitHub PR detail, the exemplar the IEP
// change view is skinned on. Same shape as the change conversation (RecordHeader +
// ViewTabs + main / Rail) so the two surfaces read as one family. The conversation
// is synthesized from the PR's data (opening comment, push/label/review events, a
// merge box derived from checks + review state), so every /pulls/<n> is coherent.
// Server Component.

const TABS = ["Conversation", "Commits", "Checks"] as const;
type Tab = (typeof TABS)[number];

const SIGN_DOT: Record<BadgeTone, string> = {
  none: "bg-muted text-muted-foreground",
  neutral: "bg-muted text-muted-foreground",
  ok: "bg-status-ok-surface text-status-ok-fg",
  warning: "bg-status-warning-surface text-status-warning-fg",
  overdue: "bg-status-overdue-surface text-status-overdue-fg",
  info: "bg-status-info-surface text-status-info-fg",
  accent: "bg-surface-accent text-primary",
};

export default async function PullDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const pr = getPull(Number(id));
  if (!pr) notFound();
  const tab: Tab = TABS.find((t) => t === sp.tab) ?? "Conversation";
  const meta = PR_STATE[pr.state];
  const merged = pr.state === "merged";

  return (
    <div className="flex min-h-0 w-full flex-col px-6 lg:px-8">
      <RecordHeader
        avatar={<InitialsAvatar initials={pr.authorInitials} size="lg" muted />}
        backHref="/pulls"
        backLabel="← Pull requests"
        title={
          <>
            {pr.title}{" "}
            <span className="font-normal text-muted-foreground">#{pr.number}</span>
          </>
        }
        status={
          <Badge variant="outline" tone={meta.tone}>
            <meta.icon /> {meta.label}
          </Badge>
        }
        meta={
          <span className="inline-flex flex-wrap items-center gap-1">
            <PersonName tone="secondary">{pr.author}</PersonName>{" "}
            {merged ? "merged" : "wants to merge"}{" "}
            <Num variant="meta">{pr.commits}</Num> commits into
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-micro text-muted-foreground">{pr.base}</code>
            from
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-micro text-muted-foreground">{pr.head}</code>
          </span>
        }
      />

      <ViewTabs
        activeId={tab}
        tabs={TABS.map((t) => ({
          id: t,
          label: t,
          count: t === "Conversation" ? pr.comments : t === "Commits" ? pr.commits : undefined,
          href: `/pulls/${pr.number}?tab=${t}`,
        }))}
      />

      <div className="py-6">
        <Columns preset="main-rail" className="[--rail-w:18rem]">
          <div className="min-w-0 space-y-4">
            {tab === "Conversation" ? (
              <>
                <Conversation pr={pr} />
                <MergeBox pr={pr} />
                <Composer authorInitials={pr.authorInitials} />
              </>
            ) : null}
            {tab === "Commits" ? <Diffstat pr={pr} /> : null}
            {tab === "Checks" ? <ChecksPanel pr={pr} /> : null}
          </div>
          <Rail>
            <MetaRail pr={pr} />
          </Rail>
        </Columns>
      </div>
    </div>
  );
}

// ── conversation ─────────────────────────────────────────────────────────────────

function Conversation({ pr }: { pr: PullRequest }) {
  const review = REVIEW[pr.review];
  return (
    <div className="space-y-4">
      {/* opening comment */}
      <div className="flex gap-3">
        <InitialsAvatar initials={pr.authorInitials} size="sm" muted className="mt-0.5" />
        <Card size="sm" className="min-w-0 flex-1 gap-0 p-0">
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-sunk px-3 py-2 text-label">
            <PersonName>{pr.author}</PersonName>
            <span className="text-muted-foreground">
              opened this pull request <Timestamp variant="inline">{pr.ago}</Timestamp>
            </span>
            <Badge variant="outline" className="font-normal text-muted-foreground">Author</Badge>
          </div>
          <div className="space-y-2 px-3 py-2 text-body leading-relaxed text-foreground">
            <p>{pr.title}.</p>
            <p className="text-muted-foreground">
              <Num variant="meta">{pr.commits}</Num> commits ·{" "}
              <span className="text-status-ok-fg">+<Num variant="meta" className="text-status-ok-fg">{pr.additions}</Num></span>{" "}
              <span className="text-status-overdue-fg">−<Num variant="meta" className="text-status-overdue-fg">{pr.deletions}</Num></span>
            </p>
          </div>
        </Card>
      </div>

      {/* events */}
      <div className="ml-1 space-y-3 border-l-2 border-border pl-4">
        <Event icon={GitCommitHorizontal} tone="neutral">
          <PersonName>{pr.author}</PersonName> pushed{" "}
          <Num variant="meta">{pr.commits}</Num> commits · <Timestamp variant="inline">{pr.ago}</Timestamp>
        </Event>
        {pr.labels.length ? (
          <Event icon={TagIcon} tone="info">
            <PersonName>{pr.reviewers[0]?.name ?? pr.author}</PersonName> added the{" "}
            {pr.labels.map((l, i) => (
              <span key={l}>
                <span className="font-medium text-foreground">{l}</span>
                {i < pr.labels.length - 1 ? ", " : ""}
              </span>
            ))}{" "}
            label{pr.labels.length > 1 ? "s" : ""}
          </Event>
        ) : null}
        {review && pr.reviewers[0] ? (
          <Event icon={review.tone === "ok" ? Check : CircleDot} tone={review.tone}>
            <PersonName>{pr.reviewers[0].name}</PersonName>{" "}
            {pr.review === "approved"
              ? "approved these changes"
              : pr.review === "changes"
                ? "requested changes"
                : "was requested for review"}{" "}
            · <Timestamp variant="inline">{pr.ago}</Timestamp>
          </Event>
        ) : null}
      </div>
    </div>
  );
}

function Event({
  icon: Icon,
  tone,
  children,
}: {
  icon: typeof Check;
  tone: BadgeTone;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", SIGN_DOT[tone])}>
        <Icon className="size-3.5" strokeWidth={2} />
      </span>
      <p className="text-label text-muted-foreground">{children}</p>
    </div>
  );
}

// ── merge box ────────────────────────────────────────────────────────────────────

function MergeBox({ pr }: { pr: PullRequest }) {
  const merged = pr.state === "merged";
  const closed = pr.state === "closed";
  const review = REVIEW[pr.review];
  const checks = pr.checks ? CHECKS[pr.checks] : null;
  const mergeable = !merged && !closed && pr.checks === "passing" && pr.review === "approved";

  if (merged) {
    return (
      <GateCard
        tone="info"
        icon={GitMerge}
        title="Pull request successfully merged and closed"
        body={`${pr.head} was merged into ${pr.base}.`}
      />
    );
  }
  if (closed) {
    return (
      <GateCard
        tone="overdue"
        icon={CircleDot}
        title="Closed without merging"
        body="This pull request was closed. No changes were merged."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
      {review ? (
        <GateLine
          tone={review.tone}
          icon={review.tone === "ok" ? Check : CircleDot}
          title={review.label}
          body={
            review.tone === "ok"
              ? "Required approvals met."
              : review.tone === "overdue"
                ? "A reviewer asked for changes before this can merge."
                : "At least 1 approving review is required by reviewers with write access."
          }
        />
      ) : null}
      {checks ? (
        <GateLine
          tone={checks.tone}
          icon={checks.tone === "ok" ? Check : CircleDot}
          title={checks.label}
          body={
            checks.tone === "ok"
              ? "Every required check has passed."
              : checks.tone === "overdue"
                ? "One or more required checks failed."
                : "Some checks haven't completed yet."
          }
        />
      ) : null}
      <div className="flex items-center gap-3 p-4">
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full",
            mergeable ? "bg-status-ok-surface text-status-ok-fg" : "bg-muted text-muted-foreground",
          )}
        >
          <GitMerge className="size-4" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <Heading variant="card" as="h3">
            {mergeable ? "This branch has no conflicts with the base branch" : "Merge blocked"}
          </Heading>
          <p className="mt-0.5 text-label text-muted-foreground">
            {mergeable
              ? "Merging can be performed automatically."
              : "Resolve the review and checks above before merging."}
          </p>
        </div>
        <Button size="sm" disabled={!mergeable}>
          <GitMerge /> Merge pull request
        </Button>
      </div>
    </div>
  );
}

function GateLine({
  tone,
  icon: Icon,
  title,
  body,
}: {
  tone: BadgeTone;
  icon: typeof Check;
  title: string;
  body: string;
}) {
  return (
    <div className="flex items-start gap-3 border-b border-border p-4">
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", SIGN_DOT[tone])}>
        <Icon className="size-4" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <Heading variant="card" as="h3">{title}</Heading>
        <p className="mt-0.5 text-label text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

function GateCard({
  tone,
  icon: Icon,
  title,
  body,
}: {
  tone: BadgeTone;
  icon: typeof Check;
  title: string;
  body: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
      <GateLine tone={tone} icon={Icon} title={title} body={body} />
    </div>
  );
}

// ── commits / checks tab bodies ──────────────────────────────────────────────────

function Diffstat({ pr }: { pr: PullRequest }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Commits" value={pr.commits} />
        <StatCard label="Additions" value={`+${pr.additions}`} tone="ok" />
        <StatCard label="Deletions" value={`−${pr.deletions}`} tone="overdue" />
      </div>
      <p className="text-label text-muted-foreground">
        Commit-by-commit and file diffs are mocked in this exemplar — the diffstat above is the
        real shape the conversation reads from.
      </p>
    </div>
  );
}

function ChecksPanel({ pr }: { pr: PullRequest }) {
  if (!pr.checks) {
    return (
      <Card className="p-4 text-label text-muted-foreground">No checks ran on this pull request.</Card>
    );
  }
  const c = CHECKS[pr.checks];
  const names = ["typecheck", "lint", "unit tests"];
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
      <div className="border-b border-border bg-surface-sunk px-4 py-2">
        <SectionLabel>{c.label}</SectionLabel>
      </div>
      {names.map((n) => (
        <div key={n} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
          <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", SIGN_DOT[c.tone])}>
            <c.icon className="size-3.5" strokeWidth={2} />
          </span>
          <span className="text-body text-foreground">{n}</span>
          <Badge variant="outline" tone={c.tone} className="ml-auto">{pr.checks}</Badge>
        </div>
      ))}
    </div>
  );
}

// ── composer + rail ──────────────────────────────────────────────────────────────

function Composer({ authorInitials }: { authorInitials: string }) {
  return (
    <div className="flex gap-3">
      <InitialsAvatar initials={authorInitials} size="sm" className="mt-0.5" />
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

function MetaRail({ pr }: { pr: PullRequest }) {
  return (
    <>
      <section>
        <SectionLabel className="mb-2">Reviewers</SectionLabel>
        {pr.reviewers.length ? (
          <ul className="space-y-2">
            {pr.reviewers.map((r, i) => (
              <li key={r.initials} className="flex items-center gap-2">
                <InitialsAvatar initials={r.initials} size="xs" muted />
                <PersonName truncate className="flex-1 text-label">{r.name}</PersonName>
                {i === 0 && pr.review === "approved" ? (
                  <Check className="size-4 shrink-0 text-status-ok-fg" strokeWidth={2} aria-label="Approved" />
                ) : (
                  <CircleDot className="size-4 shrink-0 text-status-warning-fg" strokeWidth={2} aria-label="Pending" />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-label text-muted-foreground">No reviews</p>
        )}
      </section>

      <section className="border-t border-border pt-4">
        <SectionLabel className="mb-2">Assignees</SectionLabel>
        {pr.assignees.length ? (
          <ul className="space-y-2">
            {pr.assignees.map((a) => (
              <li key={a.initials} className="flex items-center gap-2">
                <InitialsAvatar initials={a.initials} size="xs" muted />
                <PersonName truncate className="text-label">{a.name}</PersonName>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-label text-muted-foreground">No one assigned</p>
        )}
      </section>

      <section className="border-t border-border pt-4">
        <SectionLabel className="mb-2">Labels</SectionLabel>
        <div className="flex flex-wrap gap-1.5">
          {pr.labels.map((l) => (
            <Badge key={l} variant="secondary" className="font-normal">{l}</Badge>
          ))}
        </div>
      </section>

      {pr.milestone ? (
        <section className="border-t border-border pt-4">
          <SectionLabel className="mb-2">Milestone</SectionLabel>
          <p className="text-label text-foreground">{pr.milestone}</p>
        </section>
      ) : null}

      {pr.linked ? (
        <section className="border-t border-border pt-4">
          <SectionLabel className="mb-2">Linked tasks</SectionLabel>
          <Link href="/views/list" className="text-label text-primary hover:underline">
            <Num variant="meta" className="text-primary">{pr.linked}</Num> tasks in the workspace
          </Link>
        </section>
      ) : null}
    </>
  );
}
