import { createPostgresClient, userQueries } from "@iep/data";
import { DEBUG } from "./debug";

// Maps a stable persona label (used in workflow JSON casts) to the
// personId of the seeded user. The seeded user emails come from
// packages/data/src/seed/seed-personas.ts (FIXTURE_EMAILS); we resolve
// once per orchestrator session and cache.
//
// All personas live in the single `apps/web` shell; persona-scoped
// routes are gated by `requirePersonaKind` inside the app. The label
// set here is the harness's view of which seeded users exist — when
// new personas are seeded, add them here and the workflow schema's
// zod enum picks them up.

// Exported as a const array so the workflow schema can build a closed
// zod enum from it without duplicating the list. Labels are 1:1 with
// @iep/domain/rights PersonaKind — no translation layer. Renaming
// individual workflow casts was a coordinated lift through 6 JSONs
// + personas.ts + PreviewGrid; PERSONA_LABEL_TO_KIND went away.
export const PERSONA_LABELS = [
  "administrator",
  "teacher",
  "case_manager",
  "guardian",
  "specialist",
  "auditor",
] as const;

export type PersonaLabel = (typeof PERSONA_LABELS)[number];

const SEED_EMAIL: Record<PersonaLabel, string> = {
  administrator: "seed-admin@example.test",
  teacher: "seed-teacher@example.test",
  case_manager: "seed-case-manager@example.test",
  guardian: "seed-guardian@example.test",
  specialist: "seed-specialist@example.test",
  auditor: "seed-auditor@example.test",
};

export type ResolvedPersona = {
  label: PersonaLabel;
  personId: string;
  email: string;
  displayName: string;
};

export async function resolvePersonas(
  databaseUrl: string,
  labels: readonly PersonaLabel[],
): Promise<ResolvedPersona[]> {
  const { db, client } = createPostgresClient(databaseUrl, { max: 1 });
  try {
    const all = await userQueries.listUsers(db);
    const byEmail = new Map(all.map((u) => [u.email, u]));

    const out: ResolvedPersona[] = [];
    for (const label of labels) {
      const email = SEED_EMAIL[label];
      const row = byEmail.get(email);
      if (!row) {
        throw new Error(
          `Persona "${label}" not seeded — expected email "${email}" in users table. Run \`pnpm --filter @iep/data db:seed:personas\` first.`,
        );
      }
      out.push({
        label,
        personId: row.id,
        email: row.email,
        displayName: `${row.givenName} ${row.familyName}`.trim(),
      });
    }
    DEBUG("personas.resolve", "resolved", () => ({
      count: out.length,
      labels: out.map((p) => p.label),
    }));
    return out;
  } finally {
    await client.end({ timeout: 1 });
  }
}
