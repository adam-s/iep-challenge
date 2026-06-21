import { resolve } from "node:path";
import { buildFixtures } from "../fixtures";
import { DEBUG } from "../debug";

// Entry point for `pnpm --filter control-room fixtures:build`. Reads
// IEP_CONTROL_ROOM_DATABASE_URL (or DATABASE_URL as a fallback) and
// materializes every fixture in the catalog into a Postgres template DB.

async function main(): Promise<void> {
  const url =
    process.env.IEP_CONTROL_ROOM_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "fixtures:build needs IEP_CONTROL_ROOM_DATABASE_URL (or DATABASE_URL) set. Example: postgres://localhost:5432/iep_control_room",
    );
  }

  const argv = process.argv.slice(2);
  const only = argv.length > 0 ? argv : undefined;

  // The control-room package lives at <workspaceRoot>/apps/control-room/,
  // so two levels up from this script's cwd assumption.
  const workspaceRoot = resolve(process.cwd(), "..", "..");

  DEBUG("fixtures.cli", "build", () => ({ url, only, workspaceRoot }));
  await buildFixtures({ baseUrl: url, workspaceRoot, only });
  // eslint-disable-next-line no-console
  console.log("fixtures:build complete");
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
