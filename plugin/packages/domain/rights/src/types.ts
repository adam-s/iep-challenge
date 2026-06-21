/**
 * Generic types for the rights system. Don't depend on any app's
 * DB row shape — the helpers accept structural-typed `Viewer` +
 * `GraphEdge` values so each app can pass its own concrete row
 * type without conversion.
 */
import type { EdgePredicate, PersonaKind } from "./enums.js";

export type Viewer = {
  personId: string;
  kind: PersonaKind;
};

/**
 * Structural shape of a rights-graph edge. Apps may carry extra
 * columns on their concrete row type; this is the minimum the rights
 * package consults. `startAt` / `endAt` are optional and may be null —
 * absent dates mean "always active."
 */
export type GraphEdge = {
  predicate: EdgePredicate;
  subjectId: string;
  objectId: string;
  objectKind?: string | null;
  startAt?: string | null;
  endAt?: string | null;
};

export type Allow = { ok: true };
export type Deny = { ok: false; reason: string };
export type Result = Allow | Deny;

export function allow(): Allow {
  return { ok: true };
}

export function deny(reason: string): Deny {
  return { ok: false, reason };
}
