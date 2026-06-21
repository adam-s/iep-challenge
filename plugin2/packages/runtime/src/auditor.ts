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

const FRAMEWORK_RESERVED_META_KEYS = new Set<string>([
  "actor",
  "correlationId",
  "policyMode",
  "policyId",
  "policyReason",
  "principalId",
  "principalKind",
]);

const FRAMEWORK_RESERVED_EVENT_PREFIXES = ["access_control."] as const;

function isFrameworkReservedEvent(eventId: string): boolean {
  for (const prefix of FRAMEWORK_RESERVED_EVENT_PREFIXES) {
    if (eventId.startsWith(prefix)) return true;
  }
  return false;
}

export class Auditor {
  readonly #writer: AuditWriter;
   
  readonly #declaredEmitters = new Map<string, ReadonlySet<string>>();

  constructor(writer: AuditWriter) {
    this.#writer = writer;
  }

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

  forPlugin(pluginId: string): PluginAuditorContext {
    return Object.freeze({
      createEvent: (args: Parameters<PluginAuditorContext["createEvent"]>[0]) =>
        this.createEvent(pluginId, args),
    });
  }

  get writer(): AuditWriter {
    return this.#writer;
  }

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

    

    

    const mergeMeta = (
      extra: Record<string, unknown> | undefined,
    ): Record<string, unknown> | undefined => {
      if (baseMeta === undefined && extra === undefined) return undefined;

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
