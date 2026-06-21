"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getHost } from "../src/boot.js";

export interface SetPersonaResult {
  readonly ok: boolean;
  readonly error?: string;
}

export async function setPersonaCookieAction(
  personaId: string,
): Promise<SetPersonaResult> {
  const { auth } = await getHost();
  let value: string;
  try {
    value = auth.buildPersonaCookieValue(personaId);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
  const cookieStore = await cookies();
  cookieStore.set(auth.cookieName, value, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  revalidatePath("/", "layout");
  return { ok: true };
}
