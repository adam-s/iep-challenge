import "server-only";
import {
  clearPersonaCookie,
  readPersonaCookie,
  writePersonaCookie,
} from "@iep/auth/persona-from-cookie";
import type { ActingPersona, PersonaKind } from "@iep/domain/rights";
import { redirect } from "next/navigation";
import { getServices } from "./composition";
import { personaHome } from "./persona-home";

export async function getCurrentPersona(): Promise<ActingPersona | null> {
  const services = await getServices();
  const personId = await readPersonaCookie(services.config.personaSecret);
  if (!personId) return null;
  return services.rights.loadActingPersona(services.db, personId);
}

export async function setCurrentPersona(personId: string): Promise<void> {
  const services = await getServices();
  await writePersonaCookie(personId, services.config.personaSecret);
}

export async function clearCurrentPersona(): Promise<void> {
  await clearPersonaCookie();
}

// Persona-shaped route gate. If `persona` is null, send the visitor to
// the persona picker at `/`. If their kind is not in `allowed`,
// silently redirect to their own home — never show a "this shell is
// not available" debug message.
export function requirePersonaKind(
  persona: ActingPersona | null,
  allowed: readonly PersonaKind[],
): asserts persona is ActingPersona {
  if (!persona) redirect("/");
  if (!allowed.includes(persona.kind)) redirect(personaHome(persona.kind));
}
