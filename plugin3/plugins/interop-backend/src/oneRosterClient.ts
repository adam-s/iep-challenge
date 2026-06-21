/**
 * The OneRoster portal client — a SEAM, not a framework. `OneRosterClient` is
 * what the sync consumes (tests inject a fixture; the live impl below speaks
 * HTTP). The live client fetches ONE page of /users sized far above a district
 * roster (OneRoster's default page is 100 — silently syncing only the first
 * 100 students would soft-end everyone else's edges, so the limit is explicit)
 * and zod-validates the envelope: a drifted payload fails LOUDLY at the seam.
 */
import { OneRosterUsersResponse, type OneRosterUser } from "@keystone/plugin-interop-common";

export interface OneRosterClient {
  /** Every user the portal exposes (students + guardians + staff). */
  getAllUsers(): Promise<readonly OneRosterUser[]>;
}

/** Far above any single district's roster; explicit because OneRoster defaults to 100. */
const PAGE_LIMIT = 10_000;

export function createOneRosterHttpClient(args: {
  readonly baseUrl: string;
  readonly token: string;
  /** Injectable for tests; defaults to global fetch. */
  readonly fetchImpl?: typeof fetch;
}): OneRosterClient {
  const doFetch = args.fetchImpl ?? fetch;
  const base = args.baseUrl.replace(/\/$/, "");
  return {
    async getAllUsers() {
      const res = await doFetch(`${base}/users?limit=${PAGE_LIMIT}`, {
        headers: { accept: "application/json", ...(args.token !== "" ? { authorization: `Bearer ${args.token}` } : {}) },
      });
      if (!res.ok) {
        throw new Error(`OneRoster /users responded ${res.status}`);
      }
      const parsed = OneRosterUsersResponse.safeParse(await res.json());
      if (!parsed.success) {
        throw new Error(`OneRoster /users payload failed validation: ${parsed.error.issues[0]?.message ?? "unknown"}`);
      }
      return parsed.data.users;
    },
  };
}
