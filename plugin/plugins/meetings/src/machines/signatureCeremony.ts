/**
 * signatureCeremonyMachine — per-required-role signature collection.
 *
 * The original apps/meetings machine modeled this as a parallel-per-
 * role state graph with statically-declared regions. The plugin
 * version generalizes: tracks each required role's status in context
 * and transitions to `complete` when every role has either signed or
 * been excused. This avoids declaring N parallel regions for N roles
 * — districts that add new required roles via plugin-meetings-config
 * don't need a machine change.
 *
 *   collecting (initial)
 *     sign [roleNotComplete] → collecting (self, marks signed)
 *     excuse [roleNotComplete] → collecting (self, marks excused)
 *     always [allRolesComplete] → complete (final)
 *
 * Caller usage:
 *   - send `sign` or `excuse` for each required role
 *   - the `always` transition advances to `complete` automatically once
 *     every role's status is set
 *   - read snapshot.context.roleStatus for per-role breakdown
 */
import { assign, setup } from "xstate";
import type { AgreementPosture, RequiredRole } from "../tables.js";

export type SignatureCeremonyEvent =
  | {
      type: "sign";
      role: RequiredRole;
      personId: string;
      at: string;
      agreement: AgreementPosture;
    }
  | {
      type: "excuse";
      role: RequiredRole;
      personId: string;
      at: string;
      inputOnFile: boolean;
    };

export type RoleStatus =
  | { kind: "awaiting" }
  | {
      kind: "signed";
      personId: string;
      at: string;
      agreement: AgreementPosture;
    }
  | {
      kind: "excused";
      personId: string;
      at: string;
      inputOnFile: boolean;
    };

export interface SignatureCeremonyContext {
  readonly requiredRoles: readonly RequiredRole[];
  readonly roleStatus: Readonly<Record<string, RoleStatus>>;
}

const scope = setup({
  types: {
    context: {} as SignatureCeremonyContext,
    events: {} as SignatureCeremonyEvent,
    input: {} as Partial<SignatureCeremonyContext>,
  },
  guards: {
    roleIsRequired: ({ context, event }) => {
      const role =
        event.type === "sign" || event.type === "excuse"
          ? event.role
          : null;
      if (role === null) return false;
      return context.requiredRoles.includes(role);
    },
    allRolesComplete: ({ context }) => {
      for (const r of context.requiredRoles) {
        const s = context.roleStatus[r];
        if (s === undefined || s.kind === "awaiting") return false;
      }
      return context.requiredRoles.length > 0;
    },
  },
  actions: {
    applySign: assign({
      roleStatus: ({ context, event }) => {
        if (event.type !== "sign") return context.roleStatus;
        return {
          ...context.roleStatus,
          [event.role]: {
            kind: "signed",
            personId: event.personId,
            at: event.at,
            agreement: event.agreement,
          } as const,
        };
      },
    }),
    applyExcuse: assign({
      roleStatus: ({ context, event }) => {
        if (event.type !== "excuse") return context.roleStatus;
        return {
          ...context.roleStatus,
          [event.role]: {
            kind: "excused",
            personId: event.personId,
            at: event.at,
            inputOnFile: event.inputOnFile,
          } as const,
        };
      },
    }),
  },
});

export const signatureCeremonyMachine = scope.createMachine({
  id: "signatureCeremony",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<SignatureCeremonyContext>;
    const roles = i.requiredRoles ?? [];
    const initial: Record<string, RoleStatus> = { ...(i.roleStatus ?? {}) };
    for (const r of roles) {
      if (initial[r] === undefined) initial[r] = { kind: "awaiting" };
    }
    return { requiredRoles: roles, roleStatus: initial };
  },
  initial: "collecting",
  states: {
    collecting: {
      always: { target: "complete", guard: "allRolesComplete" },
      on: {
        sign: { guard: "roleIsRequired", actions: "applySign" },
        excuse: { guard: "roleIsRequired", actions: "applyExcuse" },
      },
    },
    complete: { type: "final" },
  },
});
