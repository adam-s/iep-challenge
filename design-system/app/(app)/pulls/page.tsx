import Link from "next/link";
import { CircleCheck, GitPullRequest, MessageSquare, Milestone } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Num } from "@/components/ui/num";
import { PersonName } from "@/components/ui/person-name";
import { Row } from "@/components/ui/row";
import {
  CHECKS,
  PR_STATE,
  PULLS,
  REVIEW,
  type PullRequest,
} from "@/lib/sample/pulls";

// Pull requests — the generic GitHub PR list, the exemplar of the surface language
// the IEP "changes" view is skinned on (themed around this repo). Same row grammar
// as /changes: a state glyph, title + labels, a meta line (base ← head), and a
// trailing cluster (checks · review · comments · reviewer avatars). The GitHub
// palette collapses onto the status scale. Server Component.

const TONE_TEXT: Record<BadgeTone, string> = {
  none: "text-muted-foreground",
  neutral: "text-muted-foreground",
  ok: "text-status-ok-fg",
  warning: "text-status-warning-fg",
  overdue: "text-status-overdue-fg",
  info: "text-status-info-fg",
  accent: "text-primary",
};

export default function PullsPage() {
  const open = PULLS.filter((p) => p.state === "open" || p.state === "draft").length;
  const closed = PULLS.filter((p) => p.state === "merged" || p.state === "closed").length;

  return (
    <Page>
      <PageHeader
        eyebrow="waypoint / plugin3"
        title="Pull requests"
        description="The generic PR surface the IEP change view is built on — kept as the exemplar of the review-and-merge language."
        actions={
          <Button>
            <GitPullRequest /> New pull request
          </Button>
        }
      />
      <PageBody>
        <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
          <div className="flex items-center gap-4 border-b border-border bg-surface-sunk px-4 py-2 text-label">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <GitPullRequest className="size-4 text-status-ok-fg" strokeWidth={1.75} />
              <Num variant="meta" className="text-foreground">{open}</Num> open
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <CircleCheck className="size-4" strokeWidth={1.75} />
              <Num variant="meta">{closed}</Num> closed
            </span>
          </div>
          {PULLS.map((pr) => (
            <PullRow key={pr.number} pr={pr} />
          ))}
        </div>
      </PageBody>
    </Page>
  );
}

function PullRow({ pr }: { pr: PullRequest }) {
  const meta = PR_STATE[pr.state];
  const StateIcon = meta.icon;
  const checks = pr.checks ? CHECKS[pr.checks] : null;
  const review = REVIEW[pr.review];

  return (
    <Row asChild className="items-start last:border-b-0">
      <Link href={`/pulls/${pr.number}`}>
        <StateIcon
          className={`mt-0.5 size-4 shrink-0 ${TONE_TEXT[meta.tone]}`}
          strokeWidth={1.75}
          aria-label={meta.label}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate text-body font-medium text-foreground">{pr.title}</span>
            {pr.labels.map((l) => (
              <Badge key={l} variant="secondary" className="font-normal">{l}</Badge>
            ))}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-label text-muted-foreground">
            <span>
              <Num variant="meta">#{pr.number}</Num> · {meta.verb} {pr.ago} by{" "}
              <PersonName tone="secondary">{pr.author}</PersonName>
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-micro">
              <span className="rounded bg-muted px-1 py-0.5 text-muted-foreground">{pr.base}</span>
              ←
              <span className="rounded bg-muted px-1 py-0.5 text-muted-foreground">{pr.head}</span>
            </span>
            {pr.milestone ? (
              <span className="inline-flex items-center gap-1">
                <Milestone className="size-3.5" strokeWidth={1.75} /> {pr.milestone}
              </span>
            ) : null}
            {pr.linked ? (
              <span className="text-primary">
                <Num variant="meta" className="text-primary">{pr.linked}</Num> linked tasks
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {checks ? (
            <checks.icon
              className={`size-4 ${TONE_TEXT[checks.tone]}`}
              strokeWidth={1.75}
              aria-label={checks.label}
            />
          ) : null}
          {review ? (
            <Badge variant="outline" tone={review.tone} className="hidden md:inline-flex">
              {review.label}
            </Badge>
          ) : null}
          {pr.comments > 0 ? (
            <span className="hidden items-center gap-1 text-label text-muted-foreground sm:inline-flex">
              <MessageSquare className="size-3.5" strokeWidth={1.75} />
              <Num variant="meta">{pr.comments}</Num>
            </span>
          ) : null}
          {pr.reviewers.length > 0 ? <AvatarStack people={pr.reviewers} max={3} /> : null}
        </div>
      </Link>
    </Row>
  );
}
