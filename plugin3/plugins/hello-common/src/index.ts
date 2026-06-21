/**
 * @keystone/plugin-hello-common — the shared contract. Imported by both the
 * tRPC router (`-backend`, enforce) and the page (`plugin-hello`, afford):
 *   - zod input schemas (validated server-side, typed client-side),
 *   - the `HelloStatus` wire DTO,
 *   - the **isomorphic** `helloGreetPolicy` (server enforces it, client uses
 *     the same evaluator to enable/disable the button),
 *   - the state-machine id.
 * No react, no hono, no trpc-server — pure contract.
 */
import { z } from "zod";
import { c, type Infer } from "@keystone/config-schema";
import { kindIn, policy, type Policy } from "@keystone/rights";

export const HELLO_PLUGIN_ID = "hello";

/**
 * The hello plugin's config section — the single contribution point, shared
 * by both tiers. The backend passes it to `createBackendPlugin({ config })`
 * (which validates + layer-merges + floor-enforces it and exposes the result
 * as `coreServices.config`); the frontend reads the projected `banner` via
 * `configApiRef`. This is "config out of the code": `greetings` was a hardcoded
 * array, now it's a configurable default.
 *   - greetings: the base greeting pool (the module appends more via the ext point),
 *   - maxHits:  a per-persona lifetime greet cap, `.floor()` — an overlay
 *               (district) may LOWER it (stricter) but never raise it,
 *   - banner:   `.frontend()` — the one field shipped to the SPA bundle.
 */
export const helloConfigSchema = c.object({
  greetings: c
    .list(c.string())
    .default(["Hello from the foundation"])
    .description("Base greeting pool; the extra-greetings module appends to it."),
  maxHits: c
    .number()
    .default(100)
    .floor()
    .description("Lifetime greet cap per persona; overlays may only lower it."),
  banner: c
    .string()
    .default("Welcome to Keystone")
    .frontend()
    .description("Shown atop the hello page (frontend-visible)."),
});
export type HelloConfig = Infer<typeof helloConfigSchema>;

/** The greeter state machine's id (snapshots keyed by principal). */
export const GREETER_MACHINE_ID = "hello.greeter";

/**
 * Who may greet — only case_manager/administrator personas. Declared once here
 * and evaluated in BOTH tiers (the `@keystone/rights` isomorphism): the backend
 * enforces it on `greet`, the page affords it (button enabled/disabled).
 */
export const helloGreetPolicy: Policy = policy("hello.greet", kindIn("case_manager", "administrator"));

/** Input to the `greet` mutation — zod-validated at the boundary (typed end-to-end). */
export const GreetInput = z.object({
  note: z.string().min(1, "say something").max(140, "keep it under 140 chars"),
});
export type GreetInput = z.infer<typeof GreetInput>;

/** The status DTO returned by `status` / after `greet`/`reset`. */
export interface HelloStatus {
  readonly state: "idle" | "greeted";
  readonly greeting: string;
  readonly hits: number;
}

// ── notices: the SHARED entity (cross-role + realtime exemplar) ──────────────
// Unlike the per-persona greeter, the notice board is shared: staff post to it,
// everyone (incl. family/parent) reads it. This is the vehicle for proving
// cross-role propagation — staff posts, a parent's open view updates live.

/** Who may POST a notice — case_manager/administrator only (family/parent can only read). */
export const helloPostNoticePolicy: Policy = policy("hello.postNotice", kindIn("case_manager", "administrator"));

/** The realtime topic the backend publishes to when the shared notice board changes. */
export const HELLO_NOTICES_TOPIC = "hello/notices";

/** Input to `postNotice` — zod-validated at the boundary. */
export const PostNoticeInput = z.object({
  text: z.string().min(1, "say something").max(280, "keep it under 280 chars"),
});
export type PostNoticeInput = z.infer<typeof PostNoticeInput>;

/** A posted notice (shared, readable by every authenticated persona). */
export interface Notice {
  readonly id: number;
  readonly authorId: string;
  readonly text: string;
  readonly at: string;
}
