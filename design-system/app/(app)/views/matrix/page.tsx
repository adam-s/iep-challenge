import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RATING, matrixRows, type MatrixRow, type Rating } from "@/lib/sample/views";

// Matrix view — a decision matrix rating each initiative on impact · effort ·
// urgency, with a derived outcome. Each rating is a Badge tone (the heatmap reads
// in the status palette: high=overdue, medium=warning, low=ok), so there's no raw
// color. Server Component.
const RANK: Record<Rating, number> = { high: 3, medium: 2, low: 1 };

function outcome(r: MatrixRow): { label: string; tone: BadgeTone } {
  const drive = RANK[r.impact] + RANK[r.urgency] - RANK[r.effort];
  if (drive >= 4) return { label: "Do now", tone: "ok" };
  if (drive >= 2) return { label: "Plan next", tone: "warning" };
  return { label: "Backlog", tone: "neutral" };
}

export default function MatrixView() {
  return (
    <Page>
      <PageHeader
        eyebrow="Views · Matrix"
        title="Decision matrix"
        description="Initiatives scored on impact, effort, and urgency — the heatmap drives a recommended outcome."
      />
      <PageBody>
        <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">Initiative</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Impact</TableHead>
                <TableHead>Effort</TableHead>
                <TableHead>Urgency</TableHead>
                <TableHead className="px-4 text-right">Outcome</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {matrixRows.map((r) => {
                const out = outcome(r);
                return (
                  <TableRow key={r.initiative}>
                    <TableCell className="px-4 font-medium text-foreground">{r.initiative}</TableCell>
                    <TableCell className="text-muted-foreground">{r.dept}</TableCell>
                    <RatingCell rating={r.impact} />
                    <RatingCell rating={r.effort} />
                    <RatingCell rating={r.urgency} />
                    <TableCell className="px-4 text-right">
                      <Badge variant="outline" tone={out.tone}>{out.label}</Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </PageBody>
    </Page>
  );
}

function RatingCell({ rating }: { rating: Rating }) {
  const r = RATING[rating];
  return (
    <TableCell>
      <Badge variant="outline" tone={r.tone}>{r.label}</Badge>
    </TableCell>
  );
}
