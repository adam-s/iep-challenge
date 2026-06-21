// Deadlines — single source of truth for "what dates does this matter
// owe somebody, and when?" Replaces hardcoded `30 * 86_400_000` math
// and per-page ad-hoc deadline strings.
//
// Inputs:
//   - Matter (identifiers carry the transferIn flag + adoptedPriorIep
//     timestamp; reeval anchor lives here too in a later iteration).
//   - The matter's IEP document (state, effectiveFrom/effectiveTo).
//   - Resolved timeline rules (from ctx.config.get("iep") at the
//     plugin boundary; callers pass them in so this function stays
//     pure and unit-testable).
//
// Output: a sorted list of Deadline records. The matter overview and
// matter list rows both render off this exact list so the deadline
// strings are derived identically everywhere.

import type { Document } from "@plugin/document";
import {
  FEDERAL_TIMELINE_FALLBACK,
  TIMELINE_ANNUAL_REVIEW,
  TIMELINE_TRANSFER_IN_STOPGAP,
  TIMELINE_TRIENNIAL_REEVALUATION,
  type IepTimeline,
} from "./configSchema.js";

export interface DeadlineMatter {
  readonly id: string;
  readonly title: string;
  readonly identifiers: Readonly<Record<string, unknown>>;
}

export type DeadlineTone = "info" | "warn" | "muted" | "overdue";

export interface Deadline {
  readonly id: string;
  readonly matterId: string;
  readonly label: string;
  readonly dueAt: string;
  readonly daysFromNow: number;
  readonly tone: DeadlineTone;
  readonly source: "transfer_in" | "iep_active" | "triennial_reeval" | "matter_authored";
  readonly citation?: string;
  readonly relatedDocumentId?: string;
}

export interface ResolveTimelines {
  (id: string): IepTimeline | undefined;
}

export function resolveTimelinesFromConfig(
  configured: readonly IepTimeline[] | undefined,
): ResolveTimelines {
  const source =
    configured !== undefined && configured.length > 0
      ? configured
      : FEDERAL_TIMELINE_FALLBACK;
  const byId = new Map(source.map((t) => [t.id, t]));
  return (id) => byId.get(id);
}

export function daysUntil(iso: string, now: Date = new Date()): number {
  const target = Date.parse(iso);
  if (!Number.isFinite(target)) return 0;
  return Math.round((target - now.getTime()) / 86_400_000);
}

function toneForDays(days: number): DeadlineTone {
  if (days < 0) return "overdue";
  if (days <= 14) return "warn";
  if (days <= 60) return "info";
  return "muted";
}

// Format an ISO date as a deadline-string for the row pill.
export function formatDeadlineCountdown(iso: string, now: Date = new Date()): string {
  const days = daysUntil(iso, now);
  if (days < 0) {
    return `${-days} day${-days === 1 ? "" : "s"} overdue`;
  }
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days < 14) return `in ${days} days`;
  if (days < 60) return `in ${Math.round(days / 7)} weeks`;
  return `in ${Math.round(days / 30)} months`;
}

export function formatStopgapBanner(
  stopgapEndsAtIso: string,
  now: Date = new Date(),
): string {
  const days = daysUntil(stopgapEndsAtIso, now);
  if (days < 0) {
    return `Stopgap window expired ${-days} day${-days === 1 ? "" : "s"} ago. Adopt the prior IEP or convene the team to bring services back into compliance.`;
  }
  if (days === 0) {
    return "Stopgap window ends today. Adopt the prior IEP or convene the team before close of business.";
  }
  return `Comparable services running for ${days} more day${days === 1 ? "" : "s"} (federal §300.323(e) clock).`;
}

// Compute the stopgap deadline at intake time. Single source of truth
// for the §300.323(e) clock; AddPersonForm calls this so the value
// can never drift from the matter-overview banner.
export function computeStopgapEndsAt(
  receivedAt: Date,
  resolve: ResolveTimelines,
): string {
  const rule = resolve(TIMELINE_TRANSFER_IN_STOPGAP);
  const days = rule?.days ?? 30;
  return new Date(receivedAt.getTime() + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

function readTransferIn(
  identifiers: Readonly<Record<string, unknown>>,
):
  | {
      readonly stopgapEndsAt: string;
      readonly priorDistrict: string;
    }
  | undefined {
  const raw = identifiers["transferIn"];
  if (raw === undefined || raw === null || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  if (typeof o["stopgapEndsAt"] !== "string") return undefined;
  return {
    stopgapEndsAt: o["stopgapEndsAt"],
    priorDistrict:
      typeof o["priorDistrict"] === "string" ? o["priorDistrict"] : "prior district",
  };
}

function readReevalAnchor(
  identifiers: Readonly<Record<string, unknown>>,
): string | undefined {
  const raw = identifiers["lastEligibilityDeterminedAt"];
  return typeof raw === "string" ? raw : undefined;
}

export function computeDeadlinesForMatter(input: {
  readonly matter: DeadlineMatter;
  readonly activeIep?: Document | undefined;
  readonly resolveTimelines: ResolveTimelines;
  readonly now?: Date;
}): readonly Deadline[] {
  const { matter, activeIep, resolveTimelines } = input;
  const now = input.now ?? new Date();
  const list: Deadline[] = [];

  const transferIn = readTransferIn(matter.identifiers);
  if (transferIn !== undefined) {
    const rule = resolveTimelines(TIMELINE_TRANSFER_IN_STOPGAP);
    const days = daysUntil(transferIn.stopgapEndsAt, now);
    list.push({
      id: `${matter.id}:stopgap`,
      matterId: matter.id,
      label: rule?.label ?? "30-day comparable-services stopgap",
      dueAt: transferIn.stopgapEndsAt,
      daysFromNow: days,
      tone: toneForDays(days),
      source: "transfer_in",
      ...(rule?.citation !== undefined ? { citation: rule.citation } : {}),
    });
  }

  if (activeIep !== undefined) {
    // Annual review derives from the IEP's effectiveTo when present; else
    // from effectiveFrom + the configured annual-review window.
    const effectiveTo = readProfileString(activeIep, "effectiveTo");
    const effectiveFrom = readProfileString(activeIep, "effectiveFrom");
    const rule = resolveTimelines(TIMELINE_ANNUAL_REVIEW);
    let dueAt: string | undefined;
    if (effectiveTo !== undefined) {
      dueAt = effectiveTo;
    } else if (effectiveFrom !== undefined && rule !== undefined) {
      const ms = Date.parse(effectiveFrom);
      if (Number.isFinite(ms)) {
        dueAt = new Date(ms + rule.days * 86_400_000)
          .toISOString()
          .slice(0, 10);
      }
    }
    if (dueAt !== undefined) {
      const days = daysUntil(dueAt, now);
      list.push({
        id: `${matter.id}:annual_review`,
        matterId: matter.id,
        label: rule?.label ?? "Annual IEP review",
        dueAt,
        daysFromNow: days,
        tone: toneForDays(days),
        source: "iep_active",
        ...(rule?.citation !== undefined ? { citation: rule.citation } : {}),
        relatedDocumentId: activeIep.id,
      });
    }
  }

  const reevalAnchor = readReevalAnchor(matter.identifiers);
  if (reevalAnchor !== undefined) {
    const rule = resolveTimelines(TIMELINE_TRIENNIAL_REEVALUATION);
    const ms = Date.parse(reevalAnchor);
    if (rule !== undefined && Number.isFinite(ms)) {
      const dueAt = new Date(ms + rule.days * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const days = daysUntil(dueAt, now);
      list.push({
        id: `${matter.id}:triennial_reeval`,
        matterId: matter.id,
        label: rule.label ?? "Triennial reevaluation",
        dueAt,
        daysFromNow: days,
        tone: toneForDays(days),
        source: "triennial_reeval",
        ...(rule.citation !== undefined ? { citation: rule.citation } : {}),
      });
    }
  }

  list.sort((a, b) => a.daysFromNow - b.daysFromNow);
  return list;
}

function readProfileString(doc: Document, key: string): string | undefined {
  const profile = doc.profile as Record<string, unknown> | undefined;
  if (profile === undefined) return undefined;
  // Mirror profileBody's lookup: body-nested takes priority over top-
  // level (the doc-substrate's seed wraps IEP fields under profile.body
  // alongside recipientPartyIds at profile root).
  const body = profile["body"] as Record<string, unknown> | undefined;
  if (body !== undefined) {
    const fromBody = body[key];
    if (typeof fromBody === "string") return fromBody;
  }
  const v = profile[key];
  return typeof v === "string" ? v : undefined;
}
