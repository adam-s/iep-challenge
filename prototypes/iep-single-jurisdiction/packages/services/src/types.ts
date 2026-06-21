import type { Database } from "@iep/data";
import type { EmitAuditInput } from "@iep/data";
import type { ActingPersona, PersonaKind } from "@iep/domain/rights";
import type { ZodTypeAny, z } from "zod";

// The minimum service surface performMutation itself touches. Mutator
// closures may reach further into a fuller `Services` object passed by
// the caller — those closures are typed against the caller's actual
// Services shape via the generic parameter.

export interface MutationServices {
  db: {
    transaction: <R>(fn: (tx: Database) => Promise<R>) => Promise<R>;
  };
  audit: {
    emit: (
      tx: Database,
      input: EmitAuditInput,
    ) => Promise<{ auditLogId: string; domainEventId: string }>;
  };
}

// Tagged Result. Mutators and validators return one of two shapes so the
// orchestration code can branch without throwing.
export type Result<T, E = string> =
  | { ok: true; data: T }
  | { ok: false; error: E; issues?: ValidationIssue[] };

export interface ValidationIssue {
  path: (string | number)[];
  message: string;
}

// Self-contained declaration of a single named state-mutation. The four
// concerns the presentation layer no longer owns:
//   schema   — FormData / JSON → typed input contract
//   policy   — which PersonaKinds are allowed
//   validate — optional domain-level invariant check before mutation
//   mutate   — the state change itself (returns Output)
//   audit    — the EmitAuditInput row(s) the mutation should emit
//
// `services` is the caller-supplied Services shape; mutator/audit may
// reference any field on it. performMutation only requires it satisfy
// MutationServices.

export interface MutationDefinition<
  Schema extends ZodTypeAny,
  Output,
  S extends MutationServices = MutationServices,
> {
  /** Stable, dotted-string identifier (e.g. "pwn.drafted"). Matches the
   *  audit row's `action:` column for the primary emit. */
  name: string;
  /** Zod schema parsing raw input (FormData object, JSON string, etc.). */
  schema: Schema;
  /** Allowed persona kinds. Empty array = no kind is allowed (use [] only
   *  when authorization is enforced elsewhere; otherwise list explicitly). */
  policy: readonly PersonaKind[];
  /** Optional domain-level pre-mutation invariant check. */
  validate?: (input: z.infer<Schema>) => Result<void>;
  /** State change. Runs inside the orchestrator's transaction. */
  mutate: (
    tx: Database,
    services: S,
    input: z.infer<Schema>,
    persona: ActingPersona,
  ) => Promise<Output>;
  /** Audit row(s) emitted inside the same transaction. Return an array so
   *  one mutation can emit multiple rows (e.g. data write + records-sent). */
  audit: (
    output: Output,
    input: z.infer<Schema>,
    persona: ActingPersona,
  ) => EmitAuditInput[];
}
