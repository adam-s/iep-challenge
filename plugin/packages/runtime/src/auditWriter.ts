/**
 * AuditWriter — the sink behind ctx.auditor. Records every typed
 * audit event a plugin emits.
 *
 * Per design doc §1: audit emitters are declared in
 * contributes.auditEmitters; the host validates uniqueness at
 * Phase-1 (createHost). At runtime the auditor wraps each call in a
 * begin / success | fail pair so failed attempts are recorded too.
 *
 * Phase 7.4 ships an InMemoryAuditWriter that holds events in memory.
 * Phase 7.2 will introduce a DrizzleAuditWriter that persists to an
 * `audit_events` table the host owns. The Writer is an injection
 * seam so the host's source-of-truth changes from RAM → Postgres
 * without touching plugin code or the auditor contract.
 */
/**
 * Outcomes of a single audited operation.
 *
 *   begin   — the call started (written by Auditor.createEvent).
 *   success — the call completed successfully.
 *   fail    — the call threw / returned an error.
 *   denied  — the call was rejected by the access-control policy
 *             stage BEFORE the handler ran (framework-emitted by
 *             Auditor.recordPolicyDenial — Tranche H.1). Kept
 *             distinct from `fail` so audit projections can answer
 *             "what did this user try that they couldn't?"
 *             separately from "what failed in the handler?".
 */
export type AuditOutcome = "begin" | "success" | "fail" | "denied";

export interface AuditRecord {
  readonly recordId: string;
  /** Plugin that emitted the event. */
  readonly pluginId: string;
  /** Eventid declared in contributes.auditEmitters. */
  readonly eventId: string;
  /** Stable id linking begin/success/fail rows for the same call. */
  readonly callId: string;
  readonly outcome: AuditOutcome;
  readonly severityLevel?: "low" | "medium" | "high" | "critical";
  readonly at: string;
  readonly meta?: Readonly<Record<string, unknown>>;
  /** Captured error message when outcome === "fail". */
  readonly errorMessage?: string;
}

export interface AuditWriter {
  write(record: AuditRecord): Promise<void> | void;
  /** Return all events recorded so far. Returns a defensive copy. */
  drain(): readonly AuditRecord[];
  /** Forget everything. Tests use this between cases. */
  clear(): void;
}

/**
 * Default writer. Backed by a plain array. Thread-safe for the
 * single-threaded Node model the host runs in.
 */
export class InMemoryAuditWriter implements AuditWriter {
  readonly #events: AuditRecord[] = [];

  write(record: AuditRecord): void {
    this.#events.push(record);
  }

  drain(): readonly AuditRecord[] {
    return [...this.#events];
  }

  clear(): void {
    this.#events.length = 0;
  }
}
