import Link from "next/link";
import {
  ArrowLeft,
  GitBranch,
  MessageSquare,
  ThumbsDown,
  ThumbsUp,
  UserRound,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Timestamp } from "@/components/ui/timestamp";
import { Button } from "@/components/ui/button";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { SectionLabel } from "@/components/ui/section";

// Revision diff — two columns showing the current and proposed versions of a
// plan section, line for line. Removed lines tint overdue (red), added lines
// tint ok (green), unchanged lines stay muted. The grammar of any plan
// amendment, goal edit, or notice revision. Server-rendered; the decision rail
// links to the read+commit surface rather than firing the commit here.
type Line =
  | { kind: "same"; text: string }
  | { kind: "removed"; text: string }
  | { kind: "added"; text: string };

const current: Line[] = [
  { kind: "same", text: "By June 2026, given grade-level passages from the" },
  { kind: "same", text: "third-grade benchmark set, Alex will read" },
  { kind: "removed", text: "65 words correctly per minute on three" },
  { kind: "removed", text: "consecutive weekly probes." },
  { kind: "same", text: "" },
  { kind: "same", text: "Baseline: 48 wpm (February 12, 2026)." },
  { kind: "same", text: "Measurement: AIMSweb Plus weekly probes." },
  { kind: "removed", text: "Reviewed at each progress-note cycle." },
];

const proposed: Line[] = [
  { kind: "same", text: "By June 2026, given grade-level passages from the" },
  { kind: "same", text: "third-grade benchmark set, Alex will read" },
  { kind: "added", text: "70 words correctly per minute on three" },
  { kind: "added", text: "consecutive weekly probes." },
  { kind: "same", text: "" },
  { kind: "same", text: "Baseline: 48 wpm (February 12, 2026)." },
  { kind: "same", text: "Measurement: AIMSweb Plus weekly probes." },
  { kind: "added", text: "Reviewed at each progress-note cycle and on" },
  { kind: "added", text: "trimester data days." },
];

const comments = [
  {
    id: "c1",
    author: "Lena Torres",
    role: "Speech-language",
    when: "10:02 am",
    body: "The trend supports raising the aim. I'd watch the added trimester review — it roughly doubles the data-day load.",
  },
  {
    id: "c2",
    author: "Marcus Bell",
    role: "Third-grade teacher",
    when: "11:14 am",
    body: "Comfortable with 70. The extra review cadence is fine on my side.",
  },
];

export default function RevisionDiffPage() {
  return (
    <Page>
      <Link
        href="/compositions"
        className="mt-6 inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" strokeWidth={1.75} />
        Compositions
      </Link>
      <PageHeader
        eyebrow="Composition · Revision diff"
        title="What the team is proposing to change."
        description="Two versions of Alex's reading goal, line for line. Red is leaving, green is coming in, grey is unchanged. The same shape works for any amendment, goal edit, or notice revision."
      />
      <PageBody>
        {/* Context strip */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-border bg-card px-4 py-3 text-label text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <GitBranch className="size-3.5" strokeWidth={1.75} />
            Section <span className="text-foreground">Annual goal #2 — reading</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <UserRound className="size-3.5" strokeWidth={1.75} />
            Drafted by <span className="text-foreground">Aisha Rahman</span>
          </span>
          <DeadlinePill label="Open" due="4 hours" tone="warning" className="ml-auto" />
        </div>

        <Columns preset="main-rail" className="[--rail-w:18rem]">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <DiffColumn
              eyebrow="From — current plan"
              version="v2.1 · Sep 4, 2025"
              lines={current}
              tone="removed"
            />
            <DiffColumn
              eyebrow="To — proposed amendment"
              version="v2.2 · today, 9:14 am"
              lines={proposed}
              tone="added"
            />
          </div>

          <Rail>
            <Card className="gap-0 p-4">
              <SectionLabel>
                Decide
              </SectionLabel>
              <p className="mt-2 text-body leading-relaxed text-foreground">
                Approving commits v2.2 to the plan. The change appears on the
                family portal after the next save.
              </p>
              <div className="mt-4 space-y-2">
                <Button className="w-full justify-center" size="sm">
                  <ThumbsUp /> Approve — commit to plan
                </Button>
                <Button variant="outline" className="w-full justify-center" size="sm">
                  <MessageSquare /> Request a change
                </Button>
                <Button variant="destructive" className="w-full justify-center" size="sm">
                  <ThumbsDown /> Decline
                </Button>
              </div>
              <Separator className="my-4" />
              <p className="text-label leading-relaxed text-muted-foreground">
                An amendment of this size triggers a prior written notice.{" "}
                <Link
                  href="/compositions/threshold-confirm"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  Open to read and send →
                </Link>
              </p>
            </Card>
          </Rail>
        </Columns>

        {/* Discussion */}
        <section className="max-w-3xl">
          <SectionLabel>
            Team discussion on this diff
          </SectionLabel>
          <ul className="mt-3 space-y-2">
            {comments.map((c) => (
              <li
                key={c.id}
                className="flex gap-3 rounded-lg border border-border bg-card p-4"
              >
                <InitialsAvatar name={c.author} size="sm" muted />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-body font-medium text-foreground">
                      {c.author}
                    </span>
                    <span className="text-label text-muted-foreground">
                      {c.role} · <Timestamp variant="inline">{c.when}</Timestamp>
                    </span>
                  </div>
                  <p className="mt-1 text-body leading-relaxed text-foreground">
                    {c.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </PageBody>
    </Page>
  );
}

function DiffColumn({
  eyebrow,
  version,
  lines,
  tone,
}: {
  eyebrow: string;
  version: string;
  lines: Line[];
  tone: "removed" | "added";
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <header
        className={cn(
          "flex items-baseline justify-between border-b border-border px-4 py-3",
          tone === "removed"
            ? "bg-status-overdue-surface"
            : "bg-status-ok-surface",
        )}
      >
        <div>
          <div
            className={cn(
              "text-micro font-medium uppercase tracking-[0.12em]",
              tone === "removed"
                ? "text-status-overdue-fg"
                : "text-status-ok-fg",
            )}
          >
            {eyebrow}
          </div>
          <div className="mt-0.5 text-body text-foreground">{version}</div>
        </div>
        <Badge variant="secondary" className="font-normal">
          by Aisha R.
        </Badge>
      </header>
      <ol className="py-2 font-mono text-label">
        {lines.map((l, i) => (
          <DiffLine key={i} line={l} lineNo={i + 1} />
        ))}
      </ol>
    </section>
  );
}

function DiffLine({ line, lineNo }: { line: Line; lineNo: number }) {
  const bg =
    line.kind === "removed"
      ? "bg-status-overdue-surface"
      : line.kind === "added"
        ? "bg-status-ok-surface"
        : "";
  const marker =
    line.kind === "removed" ? "−" : line.kind === "added" ? "+" : " ";
  const markerColor =
    line.kind === "removed"
      ? "text-status-overdue-fg"
      : line.kind === "added"
        ? "text-status-ok-fg"
        : "text-muted-foreground";
  return (
    <li
      className={cn(
        "grid grid-cols-[2.5rem_1rem_minmax(0,1fr)] gap-1 px-2 leading-relaxed",
        bg,
      )}
    >
      <span className="pr-2 text-right text-muted-foreground">{lineNo}</span>
      <span className={markerColor}>{marker}</span>
      <span className="text-foreground">{line.text || " "}</span>
    </li>
  );
}
