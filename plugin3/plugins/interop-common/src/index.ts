/**
 * @keystone/plugin-interop-common — the SIS interoperability contract.
 *
 * OneRoster 1.1 is the first target (WA is ~88% Skyward, whose per-district
 * portal speaks OneRoster): the zod subset below validates exactly the fields
 * the sync consumes — a payload that drifts fails LOUDLY at the seam, never as
 * silent bad rows. The roster is matched to matters via
 * `matter.identifiers.onerosterSourcedId` (the district sets the link); sync
 * writes PEOPLE + EDGES with `source: "oneroster"` provenance and never touches
 * manual rows. SIS-says-related ≠ access: the rights policies still decide what
 * an edge affords. Pure — zod + rights + config-schema only.
 */
import { z } from "zod";
import { kindIn, policy, type Policy } from "@keystone/rights";
import { c, type Infer } from "@keystone/config-schema";

export const INTEROP_PLUGIN_ID = "interop";

/** The provenance tag every row this plugin writes carries. */
export const SOURCE_ONEROSTER = "oneroster";

/** The matter-identifiers key linking a matter to its OneRoster student. */
export const ONEROSTER_STUDENT_KEY = "onerosterSourcedId";

// ── the OneRoster 1.1 payload subset ─────────────────────────────────────────
/**
 * `users` rows as Skyward serves them — ONLY the fields the sync reads.
 * `agents` are GUIDRefs to the user's guardians (parent side of the pairing);
 * `status: "tobedeleted"` is OneRoster's soft-delete (we deactivate, never drop).
 * Unknown roles pass validation and are SKIPPED by the sync (reported, not fatal).
 */
/** sourcedIds are GUID-shaped in practice; `|` and control chars are forbidden
 *  (the reconcile keys edges on a `|`-joined tuple — a hostile id must fail at
 *  the seam, not alias two edges). */
const sourcedId = z
  .string()
  .min(1)
  // eslint-disable-next-line no-control-regex
  .regex(/^[^|\x00-\x1f]+$/, "sourcedId must not contain '|' or control characters");

export const OneRosterUser = z.object({
  sourcedId,
  status: z.enum(["active", "tobedeleted"]).default("active"),
  role: z.string().min(1),
  givenName: z.string().min(1),
  familyName: z.string().min(1),
  email: z.string().nullish(),
  agents: z.array(z.object({ sourcedId: z.string().min(1) })).default([]),
});
export type OneRosterUser = z.infer<typeof OneRosterUser>;

/** GET {base}/users — the envelope OneRoster wraps the rows in. */
export const OneRosterUsersResponse = z.object({ users: z.array(OneRosterUser) });
export type OneRosterUsersResponse = z.infer<typeof OneRosterUsersResponse>;

/** OneRoster roles the sync maps to guardian people (the rest are skipped for now). */
export const GUARDIAN_ROLES = new Set(["parent", "guardian"]);

// ── the sync report (what the mutation returns + audits) ─────────────────────
export interface SyncSkip {
  readonly sourcedId: string;
  readonly reason: string;
}

/** One reconcile pass, summarized. A SECOND run against the same payload reports all zeros. */
export interface SyncReport {
  readonly peopleCreated: number;
  readonly peopleUpdated: number;
  readonly peopleDeactivated: number;
  readonly edgesAdded: number;
  readonly edgesEnded: number;
  /** Matters whose team changed this pass (each gets a staff-visible timeline event). */
  readonly mattersChanged: readonly string[];
  readonly skipped: readonly SyncSkip[];
}

// ── policy ───────────────────────────────────────────────────────────────────
/** District-level operation — administrators only (no matter scoping). */
export const interopSyncPolicy: Policy = policy("interop.sync", kindIn("administrator"));

// ── config ───────────────────────────────────────────────────────────────────
/**
 * Where the district's OneRoster portal lives. Both default EMPTY — the sync
 * mutation fails with a precondition error until configured (no accidental
 * outbound calls). The token never ships to the SPA (no `.frontend()`).
 */
export const interopConfigSchema = c.object({
  oneRosterBaseUrl: c.string().default("").description("The district's OneRoster v1.1 base URL (e.g. https://sis.example.com/ims/oneroster/v1p1)."),
  oneRosterToken: c.string().default("").description("Bearer token for the OneRoster portal (server-side only)."),
});
export type InteropConfig = Infer<typeof interopConfigSchema>;
