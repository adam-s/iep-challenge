"use server";

import { cookies } from "next/headers";
import { PERSONAS, type PersonaKind } from "@/lib/personas";
import { VIEWER_COOKIE } from "@/lib/viewer";

// Server action: switch the active viewer. The topbar PersonaSwitcher calls this
// then router.refresh()es, so every Server Component re-reads the cookie and the
// gated affordances + persona-aware copy update across the app.
export async function setViewerPersona(kind: PersonaKind): Promise<void> {
  if (!(kind in PERSONAS)) return;
  const store = await cookies();
  store.set(VIEWER_COOKIE, kind, { path: "/", sameSite: "lax" });
}
