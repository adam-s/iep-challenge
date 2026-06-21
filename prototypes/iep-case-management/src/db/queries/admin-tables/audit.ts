import "server-only";
import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { auditLogs, persons } from "@/db/schema";
import type { NodeKind } from "@/types/graph";

export interface AdminAuditRow {
  id: string;
  occurredAt: Date;
  action: string;
  resourceKind: string;
  resourceId: string;
  actorPersonId: string | null;
  actorName: string | null;
  metadata: Record<string, unknown>;
  beforeHash: string | null;
  afterHash: string | null;
  requestId: string | null;
}

export interface ListAdminAuditOpts {
  page?: number;
  pageSize?: number;
  sort?: string;
  dir?: "asc" | "desc";
  q?: string;
  /** Restrict to a single resource (used by entity detail audit tabs). */
  resourceKind?: NodeKind;
  resourceId?: string;
  actorPersonId?: string;
}

export async function listAdminAudit(
  tenantId: string,
  opts: ListAdminAuditOpts = {},
): Promise<{ rows: AdminAuditRow[]; total: number }> {
  const db = getDb();
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const q = opts.q?.trim();

  const filters = [eq(auditLogs.tenantId, tenantId)];
  if (opts.resourceKind && opts.resourceId) {
    filters.push(eq(auditLogs.resourceKind, opts.resourceKind));
    filters.push(eq(auditLogs.resourceId, opts.resourceId));
  } else if (opts.resourceKind) {
    filters.push(eq(auditLogs.resourceKind, opts.resourceKind));
  }
  if (opts.actorPersonId) {
    filters.push(eq(auditLogs.actorPersonId, opts.actorPersonId));
  }
  if (q) {
    filters.push(
      or(
        ilike(auditLogs.action, `%${q}%`),
        ilike(auditLogs.requestId, `%${q}%`),
      )!,
    );
  }
  const where = and(...filters);

  const orderCol =
    opts.sort === "action"
      ? auditLogs.action
      : opts.sort === "resource"
        ? auditLogs.resourceKind
        : auditLogs.occurredAt;
  const orderBy = (opts.dir ?? "desc") === "asc" ? asc(orderCol) : desc(orderCol);

  const rows = await db
    .select({
      id: auditLogs.id,
      occurredAt: auditLogs.occurredAt,
      action: auditLogs.action,
      resourceKind: auditLogs.resourceKind,
      resourceId: auditLogs.resourceId,
      actorPersonId: auditLogs.actorPersonId,
      metadata: auditLogs.metadata,
      beforeHash: auditLogs.beforeHash,
      afterHash: auditLogs.afterHash,
      requestId: auditLogs.requestId,
    })
    .from(auditLogs)
    .where(where)
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  const actorIds = Array.from(
    new Set(rows.map((r) => r.actorPersonId).filter((x): x is string => Boolean(x))),
  );
  const personRows = actorIds.length
    ? await db
        .select({ id: persons.id, displayName: persons.displayName })
        .from(persons)
        .where(inArray(persons.id, actorIds))
    : [];
  const nameByPerson = new Map(personRows.map((p) => [p.id, p.displayName]));

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(auditLogs)
    .where(where);

  return {
    rows: rows.map((r) => ({
      id: r.id,
      occurredAt: r.occurredAt,
      action: r.action,
      resourceKind: r.resourceKind,
      resourceId: r.resourceId,
      actorPersonId: r.actorPersonId,
      actorName: r.actorPersonId ? (nameByPerson.get(r.actorPersonId) ?? null) : null,
      metadata: (r.metadata ?? {}) as Record<string, unknown>,
      beforeHash: r.beforeHash,
      afterHash: r.afterHash,
      requestId: r.requestId,
    })),
    total: Number(total ?? 0),
  };
}
