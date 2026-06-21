/**
 * GET /api/personas
 *
 * Read-only listing of personas available for switching. Used by the snapshot
 * tooling (scripts/snapshot.mjs) so it can discover persona ids at runtime
 * without hardcoding seed UUIDs.
 *
 * Not authenticated. The prototype already exposes the switcher in the header
 * to every visitor; this is the same data in JSON form.
 */

import { NextResponse } from "next/server";
import { listPersonaOptions } from "@/lib/rights/persona";

export async function GET() {
  const options = await listPersonaOptions();
  return NextResponse.json({ personas: options });
}
