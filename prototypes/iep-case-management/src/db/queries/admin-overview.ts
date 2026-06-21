import type { ReviewerStatus } from "@/components/primitives";
import { summarizeCompliance } from "@/db/queries/compliance";
import {
  listAdminQueueBuckets,
  type AdminQueueBucket,
  type AdminQueueRow,
} from "@/db/queries/admin-queue";

export type AdminOverviewStatus = "ok" | "warning" | "overdue" | "info";

export interface AdminDecisionRow {
  id: string;
  kind: AdminQueueBucket["key"];
  decision: string;
  student: string;
  campus: string;
  owner: string;
  clock: string;
  reason: string;
  status: AdminOverviewStatus;
  action: { label: string; href: string };
}

export interface AdminRiskGroup {
  label: string;
  count: number;
  clock: string;
  ownerSummary: string;
  href: string;
  actionLabel: string;
  status: AdminOverviewStatus;
}

export interface AdminOverviewSummary {
  pendingDecisionCount: number;
  highestRiskHeadline: string;
  totalActiveIeps: number;
  totalStudents: number;
  lastUpdated: Date;
}

export interface AdminOverviewData {
  summary: AdminOverviewSummary;
  decisions: AdminDecisionRow[];
  risks: AdminRiskGroup[];
}

const BUCKET_ORDER: AdminQueueBucket["key"][] = [
  "pwn",
  "mdr",
  "surrogates",
  "records",
  "transfers",
  "section504",
];

export async function getAdminOverview(
  tenantId: string,
  now: Date,
): Promise<AdminOverviewData> {
  const [buckets, compliance] = await Promise.all([
    listAdminQueueBuckets(tenantId, now),
    summarizeCompliance(tenantId),
  ]);

  const bucketsByKey = new Map(buckets.map((b) => [b.key, b]));
  const decisions = BUCKET_ORDER.flatMap((key) => {
    const bucket = bucketsByKey.get(key);
    if (!bucket) return [];
    return [...bucket.rows]
      .sort((a, b) => reviewerStatusRank(a.status) - reviewerStatusRank(b.status))
      .map((row, index) => decisionFromRow(bucket, row, index));
  });

  return {
    summary: {
      pendingDecisionCount: decisions.length,
      highestRiskHeadline: highestRiskHeadline(buckets, decisions),
      totalActiveIeps: compliance.totalActiveIeps,
      totalStudents: compliance.totalStudents,
      lastUpdated: now,
    },
    decisions,
    risks: riskGroups(bucketsByKey, compliance),
  };
}

function decisionFromRow(
  bucket: AdminQueueBucket,
  row: AdminQueueRow,
  index: number,
): AdminDecisionRow {
  return {
    id: `${bucket.key}-${index}-${row.action?.href ?? row.name}`,
    kind: bucket.key,
    decision: row.decisionLabel ?? decisionLabel(bucket.key),
    student: row.studentName ?? row.name,
    campus: row.schoolName ?? "District",
    owner: row.ownerName ?? row.name,
    clock: row.detail ?? "Open",
    reason: row.riskLabel ?? row.roleLabel ?? bucket.heading,
    status: overviewStatus(row.status),
    action: row.action ?? { label: "Open", href: "#" },
  };
}

function riskGroups(
  bucketsByKey: Map<AdminQueueBucket["key"], AdminQueueBucket>,
  compliance: Awaited<ReturnType<typeof summarizeCompliance>>,
): AdminRiskGroup[] {
  const out: AdminRiskGroup[] = [];
  pushBucketRisk(out, bucketsByKey.get("records"), {
    label: "Records requests",
  });
  pushBucketRisk(out, bucketsByKey.get("transfers"), {
    label: "Transfer records",
  });
  pushBucketRisk(out, bucketsByKey.get("section504"), {
    label: "504 oversight",
  });
  pushBucketRisk(out, bucketsByKey.get("surrogates"), {
    label: "Legal-party gaps",
  });

  if (compliance.overdueIepCount > 0) {
    out.push({
      label: "Annual reviews overdue",
      count: compliance.overdueIepCount,
      clock: "District review clock",
      ownerSummary: "Case manager follow-up",
      href: "/compliance",
      actionLabel: "Open compliance",
      status: "overdue",
    });
  }
  if (compliance.missingNoticeCount > 0) {
    out.push({
      label: "Implementation acknowledgements",
      count: compliance.missingNoticeCount,
      clock: "Missing staff acknowledgement",
      ownerSummary: "Campus and case-manager follow-up",
      href: "/compliance",
      actionLabel: "Open compliance",
      status: "warning",
    });
  }
  if (compliance.zeroSessionServiceCount > 0) {
    out.push({
      label: "Services without sessions",
      count: compliance.zeroSessionServiceCount,
      clock: "Delivery evidence missing",
      ownerSummary: "Provider follow-up",
      href: "/compliance",
      actionLabel: "Open compliance",
      status: "warning",
    });
  }

  return out.sort((a, b) => statusRank(a.status) - statusRank(b.status));
}

function pushBucketRisk(
  out: AdminRiskGroup[],
  bucket: AdminQueueBucket | undefined,
  config: { label: string },
) {
  if (!bucket || bucket.total === 0) return;
  out.push({
    label: config.label,
    count: bucket.total,
    clock: bucketDetail(bucket),
    ownerSummary: bucket.rows[0]?.ownerName ?? "District follow-up",
    href: bucket.rows[0]?.action?.href ?? "/",
    actionLabel: bucket.rows[0]?.action ? "Open first" : "Open overview",
    status: bucketStatus(bucket),
  });
}

function highestRiskHeadline(
  buckets: AdminQueueBucket[],
  decisions: AdminDecisionRow[],
): string {
  const overdue = decisions.filter((d) => d.status === "overdue").length;
  if (overdue > 0) {
    return overdue === 1
      ? "1 overdue administrator decision."
      : `${overdue} overdue administrator decisions.`;
  }
  const pwn = buckets.find((b) => b.key === "pwn")?.total ?? 0;
  if (pwn > 0) {
    return pwn === 1
      ? "1 notice awaiting signature."
      : `${pwn} notices awaiting signature.`;
  }
  if (decisions.length > 0) {
    return decisions.length === 1
      ? "1 administrator decision queued."
      : `${decisions.length} administrator decisions queued.`;
  }
  return "No administrator decisions pending.";
}

function bucketDetail(b: AdminQueueBucket): string {
  const failed = b.rows.filter((r) => r.status === "failed").length;
  if (failed > 0) return `${failed} overdue`;
  if (b.oldestAgeDays > 0) {
    return `Oldest ${b.oldestAgeDays} day${b.oldestAgeDays === 1 ? "" : "s"} old`;
  }
  return "Open";
}

function bucketStatus(b: AdminQueueBucket): AdminOverviewStatus {
  if (b.rows.some((r) => r.status === "failed")) return "overdue";
  if (b.rows.some((r) => r.status === "changes_requested")) return "warning";
  if (b.oldestAgeDays > 5) return "warning";
  return "info";
}

function decisionLabel(kind: AdminQueueBucket["key"]): string {
  switch (kind) {
    case "pwn":
      return "Review PWN";
    case "mdr":
      return "Sign manifestation";
    case "records":
      return "Open records request";
    case "section504":
      return "Open 504 plan";
    case "transfers":
      return "Open transfer";
    case "surrogates":
      return "Appoint surrogate";
  }
}

function overviewStatus(status: ReviewerStatus): AdminOverviewStatus {
  switch (status) {
    case "failed":
      return "overdue";
    case "changes_requested":
    case "sent":
      return "warning";
    case "approved":
    case "acknowledged":
      return "ok";
    case "pending":
      return "info";
  }
}

function reviewerStatusRank(status: ReviewerStatus): number {
  return statusRank(overviewStatus(status));
}

function statusRank(status: AdminOverviewStatus): number {
  switch (status) {
    case "overdue":
      return 0;
    case "warning":
      return 1;
    case "info":
      return 2;
    case "ok":
      return 3;
  }
}
