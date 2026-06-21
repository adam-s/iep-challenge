/**
 * Auditor — the runtime backing for `ctx.auditor` in PluginContext.
 *
 * One `Auditor` per host; each plugin gets a plugin-scoped facade
 * (`makeAuditorForPlugin`) that records `pluginId` automatically and
 * validates eventId against the plugin's declared auditEmitters.
 *
 * Per design doc §7 (lifted from Backstage's coreServices.auditor
 * shape — ADOPT verdict in backstage-feature-evaluation.md):
 *   const evt = ctx.auditor.createEvent({ eventId, severityLevel, meta });
 *   try {
 *     // ... do work ...
 *     await evt.success({ outcome: "ok" });
 *   } catch (err) {
 *     await evt.fail(err);
 *   }
 *
 * createEvent() immediately writes a `begin` record so an abandoned
 * call (process exit between begin and success/fail) still leaves a
 * trail. success/fail then write paired records correlated by callId.
 */
import type { AuditEvent, PluginAuditorContext } from "@plugin/core";
import type { AuditWriter } from "./auditWriter.js";

/**
 * Audit-record meta keys reserved by the framework. The
 * ServerActionRegistry's per-call auditor wrapper stamps these on
 * every event's `meta` at createEvent time; handlers calling
 * `evt.success(extra)` / `evt.fail(err, extra)` cannot override
 * them — the auditor strips reserved keys from `extra` before
 * merging. The contract: audit attribution (who did what under
 * which policy) is framework-controlled, not handler-controlled.
 *
 * Keep this set narrow: every key here is unforgeable by handlers
 * but ALSO unsettable from inside a handler that's writing its
 * own audit row outside the framework wrapper. The set should
 * match exactly what the framework stamps.
 */
const FRAMEWORK_RESERVED_META_KEYS = new Set<string>([
  "actor",
  "correlationId",
  "policyMode",
  "policyId",
  "policyReason",
  "principalId",
  "principalKind",
]);

/**
 * Audit-event channel prefixes the framework reserves. Plugins
 * cannot declare emitters in these namespaces — doing so would
 * let a malicious plugin mint forged framework-emitted rows
 * (e.g. fake `access_control.denied` entries) that investigators
 * couldn't distinguish from real denials.
 *
 * Currently reserved: `access_control.` (denial path).
 */
const FRAMEWORK_RESERVED_EVENT_PREFIXES = ["access_control."] as const;

function isFrameworkReservedEvent(eventId: string): boolean {
  for (const prefix of FRAMEWORK_RESERVED_EVENT_PREFIXES) {
    if (eventId.startsWith(prefix)) return true;
  }
  return false;
}

export class Auditor {
  readonly #writer: AuditWriter;
  /** plugin id → declared eventId set. Populated by createHost. */
  readonly #declaredEmitters = new Map<string, ReadonlySet<string>>();

  constructor(writer: AuditWriter) {
    this.#writer = writer;
  }

  /**
   * Set the declared `auditEmitters` channels for a plugin. Called
   * once during activate() with the manifest's contributions.
   *
   * Refuses framework-reserved channel prefixes (`access_control.*`):
   * a plugin that tries to declare these would be able to mint
   * forged framework-emitted rows. Investigators querying
   * denial rows must not see plugin-minted forgeries alongside
   * real ones.
   */
  declareEmitters(pluginId: string, emitters: readonly string[]): void {
    for (const eventId of emitters) {
      if (isFrameworkReservedEvent(eventId)) {
        throw new Error(
          `plugin "${pluginId}" attempted to declare framework-reserved ` +
            `audit channel "${eventId}" — channels starting with ` +
            `${FRAMEWORK_RESERVED_EVENT_PREFIXES.join(", ")} are emitted ` +
            `only by the framework and cannot be claimed by plugins`,
        );
      }
    }
    this.#declaredEmitters.set(pluginId, new Set(emitters));
  }

  /**
   * Build the plugin-scoped facade exposed as `ctx.auditor`. Captures
   * `pluginId` and the declared emitters set in the closure.
   */
  forPlugin(pluginId: string): PluginAuditorContext {
    return Object.freeze({
      createEvent: (args: Parameters<PluginAuditorContext["createEvent"]>[0]) =>
        this.createEvent(pluginId, args),
    });
  }

  /** Underlying writer; tests + admin UI read events via this. */
  get writer(): AuditWriter {
    return this.#writer;
  }

  /**
   * Framework-level record of an access-control denial (Tranche H.1).
   * Bypasses the plugin's declared-emitters check because the
   * channel is owned by the framework, not the plugin whose action
   * was denied. Writes a single row (not the begin/success/fail
   * triple) — a denial is its own atomic event.
   *
   * The `pluginId` is the owner of the denied action; the
   * `correlationId` threads cross-plugin chains (G.3).
   */
  async recordPolicyDenial(args: {
    readonly pluginId: string;
    readonly action: string;
    readonly actor: string;
    readonly callId: string;
    readonly policyId: string;
    readonly reason: string;
    readonly principalKind: string;
    readonly principalId: string;
  }): Promise<void> {
    // External review P2 — was fire-and-forget (`void
    // this.#writer.write(...)`). With a future async DB-backed
    // writer, a write rejection would propagate as an
    // unhandled promise rejection AND the registry would
    // return a denial without the audit row landing. Now
    // awaited; the caller (registry's #recordDenial) awaits
    // this so the deny result is only returned after audit
    // persists.
    await this.#writer.write({
      recordId: crypto.randomUUID(),
      pluginId: args.pluginId,
      eventId: "access_control.denied",
      callId: args.callId,
      outcome: "denied",
      severityLevel: "medium",
      at: new Date().toISOString(),
      errorMessage: args.reason,
      meta: {
        action: args.action,
        actor: args.actor,
        correlationId: args.callId,
        policyId: args.policyId,
        principalKind: args.principalKind,
        principalId: args.principalId,
      },
    });
  }

  private createEvent(
    pluginId: string,
    args: {
      eventId: string;
      severityLevel?: "low" | "medium" | "high" | "critical";
      meta?: Record<string, unknown>;
    },
  ): AuditEvent {
    // Framework-reserved channels cannot be emitted via the
    // plugin-scoped facade, regardless of declareEmitters
    // state. Lenient mode (no declareEmitters call) accepts any
    // event id but MUST still refuse the framework prefixes.
    if (isFrameworkReservedEvent(args.eventId)) {
      throw new Error(
        `plugin "${pluginId}" cannot emit framework-reserved event ` +
          `"${args.eventId}" — channels starting with ` +
          `${FRAMEWORK_RESERVED_EVENT_PREFIXES.join(", ")} are emitted ` +
          `only by the framework`,
      );
    }
    const declared = this.#declaredEmitters.get(pluginId);
    if (declared !== undefined && !declared.has(args.eventId)) {
      throw new Error(
        `plugin "${pluginId}": eventId "${args.eventId}" was not declared in contributes.auditEmitters — every audit channel must be declared up front`,
      );
    }
    const callId = crypto.randomUUID();
    const writer = this.#writer;
    const baseMeta = args.meta;
    const severityLevel = args.severityLevel;
    // Per-call meta (actor, correlationId, etc.) declared at
    // createEvent() time must also land on the matching success/fail
    // records — otherwise audit projections can only correlate
    // chains via `begin` rows. success(meta) / fail(_, meta) extra
    // wins ONLY on non-framework keys; the framework-reserved keys
    // below are pinned to whatever baseMeta declared at createEvent
    // time, so a handler cannot rename actor / correlationId /
    // policy attribution mid-event.
    const mergeMeta = (
      extra: Record<string, unknown> | undefined,
    ): Record<string, unknown> | undefined => {
      if (baseMeta === undefined && extra === undefined) return undefined;
      // Build extra-without-reserved so handler-supplied keys
      // never override framework attribution.
      const extraSafe: Record<string, unknown> = {};
      if (extra !== undefined) {
        for (const [k, v] of Object.entries(extra)) {
          if (!FRAMEWORK_RESERVED_META_KEYS.has(k)) extraSafe[k] = v;
        }
      }
      return { ...(baseMeta ?? {}), ...extraSafe };
    };
    void writer.write({
      recordId: crypto.randomUUID(),
      pluginId,
      eventId: args.eventId,
      callId,
      outcome: "begin",
      ...(severityLevel !== undefined ? { severityLevel } : {}),
      at: new Date().toISOString(),
      ...(baseMeta !== undefined ? { meta: baseMeta } : {}),
    });
    // NB: the begin write above is intentionally fire-and-
    // forget. createEvent must return synchronously so the
    // handler can capture the AuditEvent without await; the
    // begin record is informational ("this call started"), not
    // load-bearing for authorization. success/fail writes ARE
    // awaited inside the returned closures.
    // Iter 43: idempotency guard. Calling success() or fail() more
    // than once for the same AuditEvent silently produced multiple
    // terminal rows (two success / success+fail) under the same
    // callId, violating the per-call audit invariant "one begin →
    // one terminal." Audit queries that count terminals would
    // double-count corrupted events. The first call settles the
    // event; subsequent calls throw to surface the handler bug.
    let settled: "success" | "fail" | undefined;
    const refuseDoubleSettle = (attempted: "success" | "fail"): void => {
      if (settled !== undefined) {
        throw new Error(
          `AuditEvent for "${args.eventId}" (callId=${callId}) was already ` +
            `settled with "${settled}" — calling .${attempted}() now would ` +
            `write a duplicate terminal row. An audit call has exactly one ` +
            `terminal outcome; settle once per call.`,
        );
      }
    };
    return {
      async success(meta) {
        refuseDoubleSettle("success");
        settled = "success";
        const merged = mergeMeta(meta);
        await writer.write({
          recordId: crypto.randomUUID(),
          pluginId,
          eventId: args.eventId,
          callId,
          outcome: "success",
          ...(severityLevel !== undefined ? { severityLevel } : {}),
          at: new Date().toISOString(),
          ...(merged !== undefined ? { meta: merged } : {}),
        });
      },
      async fail(error, meta) {
        refuseDoubleSettle("fail");
        settled = "fail";
        const merged = mergeMeta(meta);
        await writer.write({
          recordId: crypto.randomUUID(),
          pluginId,
          eventId: args.eventId,
          callId,
          outcome: "fail",
          ...(severityLevel !== undefined ? { severityLevel } : {}),
          at: new Date().toISOString(),
          errorMessage:
            error instanceof Error ? error.message : String(error),
          ...(merged !== undefined ? { meta: merged } : {}),
        });
      },
    };
  }
}
