/**
 * Config section schema for the directory — Phase E / T8 of the
 * access-control migration. Moves the seed-parties array out of
 * TypeScript and into layered YAML the admin can edit.
 *
 * Today (T8): the schema describes the shape; federal.yml ships the
 * canonical seed. The plugin's `activate()` reads from
 * `ctx.config.get("directory")`; when the merged config is absent
 * (empty Source / no overlay), the in-TS `SEED_PARTIES` fallback
 * keeps dev parity.
 *
 * Future (T9): admin form editor writes Op[] back to the source;
 * the persisted layer (district / school) overrides the federal
 * floor on whatever fields don't carry `.floor()`.
 */
import { c, type Infer } from "@plugin/core";
import { PERSONA_KINDS } from "@plugin/domain-rights";

export const directorySection = c.object({
  parties: c.list(
    c.object({
      id: c.string(),
      displayName: c.string(),
      kind: c.enum(PERSONA_KINDS),
      role: c.string(),
      initials: c.string(),
      personaCapable: c.boolean(),
    }),
  ),
});

export type DirectoryConfig = Infer<typeof directorySection>;
