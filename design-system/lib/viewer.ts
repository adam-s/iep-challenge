import { cookies } from "next/headers";
import { DEFAULT_PERSONA, PERSONAS, type PersonaKind } from "@/lib/personas";

// The active viewer — read server-side from the cookie the topbar switcher sets.
// Surfaces await this, then gate affordances with canPerform(persona, …) and
// resolve persona-aware copy with labelFor(persona, …).
export const VIEWER_COOKIE = "viewer-persona";

export async function getViewerPersona(): Promise<PersonaKind> {
  const store = await cookies();
  const value = store.get(VIEWER_COOKIE)?.value;
  return value && value in PERSONAS ? (value as PersonaKind) : DEFAULT_PERSONA;
}
