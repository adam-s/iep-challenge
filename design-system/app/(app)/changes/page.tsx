import Link from "next/link";
import {
  CircleCheck,
  GitPullRequest,
  GraduationCap,
  MessageSquare,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { Num } from "@/components/ui/num";
import { PersonName } from "@/components/ui/person-name";
import { Row } from "@/components/ui/row";
import {
  CHANGES,
  CHANGE_STATE,
  requiredSigners,
  signedCount,
  waitingOn,
  type IepChange,
} from "@/lib/sample/changes";

// Changes — the caseload as GitHub's "Pull requests" list. Each row is an IEP
// revision across the case manager's caseload: a state glyph, the student + plan
// title + labels, a meta line, the §300.321 signature progress, comments, and the
// reviewer avatar stack. Rows open the conversation at /changes/<id>. Re-composed
// from the proto on Row + Badge tones (the GitHub palette collapses onto the
// status scale). Server Component.

// Leading state glyph — colored by the same tone the state Badge carries.
const TONE_TEXT: Record<BadgeTone, string> = {
  none: "text-muted-foreground",
  neutral: "text-muted-foreground",
  ok: "text-status-ok-fg",
  warning: "text-status-warning-fg",
  overdue: "text-status-overdue-fg",
  info: "text-status-info-fg",
  accent: "text-primary",
};

export default function ChangesPage() {
  const open = CHANGES.filter((c) => c.state !== "active").length;
  const active = CHANGES.filter((c) => c.state === "active").length;

  return (
    <Page>
      <PageHeader
        eyebrow="Caseload"
        title="IEP changes"
        description="An IEP change is a pull request against a student's plan — reviewers are the §300.321 team, and the last required signature activates it."
        actions={
          <Button>
            <GitPullRequest /> New change
          </Button>
        }
      />
      <PageBody>
        <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
          {/* Open / Active count strip — GitHub's list header. */}
          <div className="flex items-center gap-4 border-b border-border bg-surface-sunk px-4 py-2 text-label">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <GitPullRequest className="size-4 text-status-warning-fg" strokeWidth={1.75} />
              <Num variant="meta" className="text-foreground">{open}</Num> open
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <CircleCheck className="size-4 text-status-info-fg" strokeWidth={1.75} />
              <Num variant="meta">{active}</Num> active
            </span>
          </div>
          {CHANGES.map((c) => (
            <ChangeRow key={c.id} change={c} />
          ))}
        </div>
      </PageBody>
    </Page>
  );
}

function ChangeRow({ change: c }: { change: IepChange }) {
  const meta = CHANGE_STATE[c.state];
  const StateIcon = meta.icon;
  const need = requiredSigners(c).length;
  const have = signedCount(c);
  const waiting = waitingOn(c);
  const sigTone: BadgeTone =
    c.state === "active" ? "info" : have === need ? "ok" : "warning";

  return (
    <Row asChild className="items-start last:border-b-0">
      <Link href={`/changes/${c.id}`}>
        <StateIcon
          className={`mt-0.5 size-4 shrink-0 ${TONE_TEXT[meta.tone]}`}
          strokeWidth={1.75}
          aria-label={meta.label}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate text-body font-medium text-foreground">
              <PersonName>{c.student}</PersonName>
              <span className="text-muted-foreground"> — {c.title}</span>
            </span>
            {c.labels.map((l) => (
              <Badge key={l} variant="secondary" className="font-normal">
                {l}
              </Badge>
            ))}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-label text-muted-foreground">
            <span>
              <Num variant="meta">#{c.number}</Num> · {meta.verb} {c.ago} by{" "}
              <PersonName tone="secondary">{c.author}</PersonName>
            </span>
            <span className="inline-flex items-center gap-1">
              <GraduationCap className="size-3.5" strokeWidth={1.75} />
              {c.grade} · {c.school}
            </span>
            {c.due !== "—" ? (
              <DeadlinePill variant="inline" due={c.due} />
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {need > 0 ? (
            <Badge
              variant="outline"
              tone={sigTone}
              title={
                waiting.length
                  ? `Waiting on ${waiting.map((s) => s.name).join(", ")}`
                  : "All required signatures collected"
              }
            >
              {have}/{need} signed
            </Badge>
          ) : null}
          {c.comments > 0 ? (
            <span className="hidden items-center gap-1 text-label text-muted-foreground sm:inline-flex">
              <MessageSquare className="size-3.5" strokeWidth={1.75} />
              <Num variant="meta">{c.comments}</Num>
            </span>
          ) : null}
          {c.signers.length > 0 ? (
            <AvatarStack people={c.signers} max={3} />
          ) : null}
        </div>
      </Link>
    </Row>
  );
}
