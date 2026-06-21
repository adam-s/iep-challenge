import "server-only";
import { cookies } from "next/headers";
import { signPersonaToken, verifyPersonaToken } from "./persona-token";

const COOKIE_NAME = "iep_persona";
const COOKIE_MAX_AGE_SECONDS = 86_400;

// Single shared cookie between top-level apps/web and the control-room
// preview iframe. Clicking a persona cell in control-room flips the
// operator's session too, which is the intended behavior for solo dev
// work. A previous iteration split this into a separate
// iep_persona_preview cookie scoped to iframe context via the
// Sec-Fetch-Dest header; we reverted because the isolation surprised
// the operator more than it helped.

// Verifies the signed cookie and returns the encoded personId, or null
// on missing/tampered/expired token. App-side glue wraps this with the
// service-layer persona loader to resolve the full ActingPersona.
export async function readPersonaCookie(
  secret: string,
): Promise<string | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyPersonaToken(token, secret, COOKIE_MAX_AGE_SECONDS * 1000);
}

export async function writePersonaCookie(
  personId: string,
  secret: string,
): Promise<void> {
  const token = signPersonaToken(personId, secret);
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}

export async function clearPersonaCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
