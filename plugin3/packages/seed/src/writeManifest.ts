/**
 * Writer for MANIFEST.md — `pnpm --filter @keystone/seed manifest`. Renders the
 * manifest from the SCENARIOS registry and writes it beside package.json. The
 * checked-in file is kept honest by manifest.test.ts (fails if stale).
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderManifest } from "./manifest.js";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "MANIFEST.md");
writeFileSync(out, renderManifest(), "utf8");
// eslint-disable-next-line no-console -- a CLI writer; this is its only output.
console.log(`wrote ${out}`);
