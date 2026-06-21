/**
 * The hello tRPC router — the exemplar of every mutation seam in one place.
 * Built inside `registerInit` so it closes over the injected services. Each
 * procedure:
 *   - is `protectedProcedure` (requires `ctx.principal` — identity),
 *   - `greet` ENFORCES `helloGreetPolicy` via the access-control service
 *     (the same policy the page affords with — isomorphic),
 *   - advances the greeter machine through the FlowStore (state machine),
 *   - persists hits/note in Drizzle and EMITS an audit event,
 *   - returns the typed `HelloStatus` DTO.
 *
 * The exported `HelloRouter` TYPE is what the frontend tRPC client imports
 * (type-only) for end-to-end typing.
 */
import { sql } from "drizzle-orm";
import {
  router,
  protectedProcedure,
  TRPCError,
  type AccessControlService,
  type AuditorService,
  type DeadlinesService,
  type DrizzleClient,
  type Principal,
} from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import {
  GreetInput,
  helloGreetPolicy,
  helloPostNoticePolicy,
  PostNoticeInput,
  type HelloStatus,
  type Notice,
} from "@keystone/plugin-hello-common";
import { greeterMachine } from "./greeterMachine.js";

export interface HelloRouterDeps {
  readonly db: DrizzleClient;
  readonly flowStore: FlowStore;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  readonly deadlines: DeadlinesService;
  /** Config-provided base pool + module-contributed greetings (the extension point). */
  readonly greetings: ReadonlyArray<string>;
  /** Config-provided lifetime greet cap per persona (`.floor()` — overlays may only lower it). */
  readonly maxHits: number;
  /** Called AFTER a notice is committed, so the realtime seam can notify subscribers. */
  readonly onNoticePosted?: () => void;
}

export function createHelloRouter(deps: HelloRouterDeps) {
  const buildStatus = (principal: Principal): HelloStatus => {
    const state = deps.flowStore.state(greeterMachine, principal.id) as HelloStatus["state"];
    const row = deps.db.get<{ hits: number; last_note: string | null }>(
      sql`SELECT hits, last_note FROM hello_greetings WHERE principal_id = ${principal.id}`,
    );
    const hits = row?.hits ?? 0;
    // hits is 0 only when not greeted; guard the index regardless (no negative modulo).
    const greeting =
      state === "greeted" && hits > 0
        ? `${deps.greetings[(hits - 1) % deps.greetings.length] ?? deps.greetings[0]!} — "${row?.last_note ?? ""}"`
        : "Not greeted yet.";
    return { state, greeting, hits };
  };

  return router({
    status: protectedProcedure.query(({ ctx }) => buildStatus(ctx.principal)),

    greet: protectedProcedure.input(GreetInput).mutation(({ ctx, input }) => {
      // 1. ENFORCE the policy (server side of the isomorphism), before any write.
      const decision = deps.accessControl.canPerform(helloGreetPolicy, {}, ctx.principal);
      if (!decision.allowed) {
        throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      }
      // 2–4 are ONE transaction: machine snapshot, projection write, and audit
      // commit together or roll back together. A throw anywhere (incl. CONFLICT)
      // rolls back the machine advance, so state never desyncs from the table.
      return deps.db.transaction(() => {
        // Config-driven cap (the .floor() field): block once the lifetime hits
        // reach maxHits — checked first so a capped greet never advances the
        // machine. An overlay may lower maxHits (stricter), never raise it.
        const existing = deps.db.get<{ hits: number }>(
          sql`SELECT hits FROM hello_greetings WHERE principal_id = ${ctx.principal.id}`,
        );
        if ((existing?.hits ?? 0) >= deps.maxHits) {
          throw new TRPCError({ code: "CONFLICT", message: `greeting limit reached (${deps.maxHits})` });
        }
        const advanced = deps.flowStore.send(greeterMachine, ctx.principal.id, { type: "GREET" });
        if (!advanced.changed) {
          throw new TRPCError({ code: "CONFLICT", message: "already greeted — reset first" });
        }
        deps.db.run(
          sql`INSERT INTO hello_greetings (principal_id, hits, last_note)
              VALUES (${ctx.principal.id}, 1, ${input.note})
              ON CONFLICT(principal_id) DO UPDATE SET hits = hits + 1, last_note = ${input.note}`,
        );
        deps.auditor.emit({
          channel: "hello",
          action: "greeted",
          principalId: ctx.principal.id,
          targetId: ctx.principal.id,
          payload: { note: input.note },
        });
        // The DEADLINES exemplar (hello mirrors every foundation seam): arm a
        // follow-up clock with the greet, in the SAME transaction; reset
        // satisfies it. The lapse sentence is authored at arm time.
        deps.deadlines.arm({
          targetId: ctx.principal.id,
          clockId: "follow_up",
          channel: "hello",
          dueAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
          notice: { visibility: "staff", title: "Greeting follow-up due" },
        });
        return buildStatus(ctx.principal);
      });
    }),

    // The auditor's byTargets read, exercised end-to-end (hello mirrors every
    // foundation API): the caller's own greet/reset trail, oldest-first.
    myAuditTrail: protectedProcedure.query(({ ctx }): ReadonlyArray<{ readonly action: string; readonly at: string }> =>
      deps.auditor.byTargets("hello", [ctx.principal.id]).map((e) => ({ action: e.action, at: e.at })),
    ),

    // reset is a state mutation too — same discipline: enforce the policy, run
    // atomically, and audit it. (An exemplar must not ship one guarded mutation
    // and one unguarded one — the unguarded shape gets copied into real plugins.)
    reset: protectedProcedure.mutation(({ ctx }) => {
      const decision = deps.accessControl.canPerform(helloGreetPolicy, {}, ctx.principal);
      if (!decision.allowed) {
        throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      }
      return deps.db.transaction(() => {
        // park() — the FlowStore's force-to-state seam (the seed system's
        // primitive; mirrored here per the foundation-API rule). Reset is
        // semantically "park back at the start", whatever the current state —
        // unlike send(RESET), it cannot silently no-op from a future state the
        // RESET event doesn't cover.
        deps.flowStore.park(greeterMachine.id, ctx.principal.id, "idle");
        deps.deadlines.satisfy(ctx.principal.id, "follow_up");
        deps.auditor.emit({ channel: "hello", action: "reset", principalId: ctx.principal.id, targetId: ctx.principal.id });
        return buildStatus(ctx.principal);
      });
    }),

    // ── the SHARED notice board (cross-role + realtime) ──────────────────────
    // notices is readable by ANY authenticated persona (a parent reads what
    // staff posted); postNotice is staff-only. After a post commits we ping the
    // realtime seam so every open reader refetches — staff posts, parent sees it.
    notices: protectedProcedure.query((): ReadonlyArray<Notice> =>
      deps.db.all<Notice>(
        sql`SELECT id, author_id AS authorId, text, at FROM hello_notices ORDER BY id DESC LIMIT 50`,
      ),
    ),

    postNotice: protectedProcedure.input(PostNoticeInput).mutation(({ ctx, input }): Notice => {
      const decision = deps.accessControl.canPerform(helloPostNoticePolicy, {}, ctx.principal);
      if (!decision.allowed) {
        throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      }
      const notice = deps.db.transaction((): Notice => {
        const row = deps.db.get<Notice>(
          sql`INSERT INTO hello_notices (author_id, text, at)
              VALUES (${ctx.principal.id}, ${input.text}, ${new Date().toISOString()})
              RETURNING id, author_id AS authorId, text, at`,
        );
        if (row === undefined) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "notice insert returned no row" });
        }
        deps.auditor.emit({
          channel: "hello",
          action: "notice.posted",
          principalId: ctx.principal.id,
          payload: { text: input.text },
        });
        return row;
      });
      // Notify realtime subscribers AFTER the commit — best-effort: a realtime
      // failure must NOT fail an already-committed write (which would prompt a
      // retry → duplicate notice).
      try {
        deps.onNoticePosted?.();
      } catch {
        // swallow — the notice is committed; realtime is fire-and-forget
      }
      return notice;
    }),
  });
}

export type HelloRouter = ReturnType<typeof createHelloRouter>;
