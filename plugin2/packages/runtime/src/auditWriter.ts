/**
 * AuditWriter — the sink behind ctx.auditor. Records every typed
 * audit event a plugin emits.
 *
 * Per design doc §1: audit emitters are declared in
 * contributes.auditEmitters; the host validates uniqueness at
 * Phase-1 (createHost). At runtime the auditor wraps each call in a
 * begin / success | fail pair so failed attempts are recorded too.
 *
 * Today the host wires an InMemoryAuditWriter that holds events in RAM.
 * A DrizzleAuditWriter that persists to an `audit_events` table the
 * host owns is a follow-on. The Writer is an injection seam so the
 * host's source-of-truth changes from RAM → Postgres without touching
 * plugin code or the auditor contract.
 */
 
export type AuditOutcome = "begin" | "success" | "fail" | "denied";

export interface AuditRecord {
  readonly recordId: string;
   
  readonly pluginId: string;
   
  readonly eventId: string;
   
  readonly callId: string;
  readonly outcome: AuditOutcome;
  readonly severityLevel?: "low" | "medium" | "high" | "critical";
  readonly at: string;
  readonly meta?: Readonly<Record<string, unknown>>;
   
  readonly errorMessage?: string;
}

export interface AuditWriter {
  write(record: AuditRecord): Promise<void> | void;
   
  drain(): readonly AuditRecord[];
   
  clear(): void;
}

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
