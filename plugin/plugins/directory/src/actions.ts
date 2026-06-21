/**
 * Directory server actions — iter 71 (admin provisioning).
 *
 * Today: one action — `addPerson` — for the admin to add a runtime
 * staff member. Gated to administrator persona via inline check
 * inside the handler (the first inline persona-kind check in the
 * plugin tree; existing actions use either OPEN_H1 or edge-based
 * policies).
 *
 * When a second action across plugins needs this gate, promote to
 * a framework-level access-control predicate (D-0048 vocabulary).
 */
import { defineServerAction, identityApiRef, type PolicyRef } from "@plugin/core";
import {
  addPersonActionRef,
  type AddPersonInput,
  type AddPersonOutput,
} from "./apiRefs.js";
import { getDirectoryStore } from "./store.js";
import { PERSONA_KINDS, type Person } from "./schema.js";

const OPEN_FOR_ADMIN: PolicyRef = {
  kind: "open",
  reason:
    "iter 71 — admin-only check inline in handler. Promote to a personaKind-based access policy when a second plugin needs the same gate.",
};

function requireString(
  v: unknown,
  field: string,
  action: string,
): string {
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`${action}: input.${field} must be a non-empty string`);
  }
  return v;
}

export const addPerson = defineServerAction({
  name: "addPerson",
  ref: addPersonActionRef,
  policy: OPEN_FOR_ADMIN,
  targetShape: {},
  // identityApiRef is host-registered post-activation (no plugin
  // contributes it), so we can't list it in action.deps. The handler
  // resolves it ad-hoc via ctx.api.getOptional below.
  validateInput(raw): AddPersonInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("addPerson: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const id = requireString(r.id, "id", "addPerson");
    const displayName = requireString(r.displayName, "displayName", "addPerson");
    const kindRaw = requireString(r.kind, "kind", "addPerson");
    if (!PERSONA_KINDS.includes(kindRaw as Person["kind"])) {
      throw new Error(
        `addPerson: input.kind must be one of ${PERSONA_KINDS.join(", ")}`,
      );
    }
    return {
      id,
      kind: kindRaw as Person["kind"],
      displayName,
    };
  },
  async handler(input, ctx): Promise<AddPersonOutput> {
    // Iter 71: defense-in-depth admin gate. The pages also check
    // persona.kind === "administrator" before rendering the form,
    // but a hostile client could call the action directly; this
    // check is the floor.
    const identity = ctx.api.getOptional(identityApiRef);
    if (identity === undefined) {
      throw new Error(
        "addPerson: identity api not registered; cannot verify admin",
      );
    }
    const persona = await identity.getActivePersona();
    if (persona?.kind !== "administrator") {
      throw new Error(
        "addPerson: only administrators may add directory entries",
      );
    }
    const createdAt = new Date().toISOString();
    const evt = ctx.auditor.createEvent({
      eventId: "directory.person_added",
      severityLevel: "medium",
      meta: { id: input.id, kind: input.kind, byActor: ctx.actor },
    });
    try {
      const store = getDirectoryStore();
      store.addPerson({
        id: input.id,
        kind: input.kind,
        displayName: input.displayName,
      });
      const out: AddPersonOutput = { id: input.id, createdAt };
      await evt.success({ id: input.id, kind: input.kind });
      return out;
    } catch (err) {
      await evt.fail(err);
      throw err;
    }
  },
});
