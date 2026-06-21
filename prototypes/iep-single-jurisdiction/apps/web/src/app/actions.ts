"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getServices } from "../lib/composition";
import {
  clearCurrentPersona,
  getCurrentPersona,
  setCurrentPersona,
} from "../lib/persona";
import { personaHome } from "../lib/persona-home";

const PersonIdSchema = z.string().uuid();

// Server action invoked by the persona picker. Sets the persona cookie
// and redirects to that persona's landing path. Same-origin redirect,
// no cross-app jump.
export async function enterAs(personId: string): Promise<void> {
  if (!PersonIdSchema.safeParse(personId).success) {
    redirect("/");
  }
  const services = await getServices();
  const persona = await services.rights.loadActingPersona(services.db, personId);
  if (!persona) redirect("/");
  await setCurrentPersona(personId);
  await services.audit.emit(services.db, {
    actorPersonId: persona.personId,
    action: "session.persona_set",
    resourceKind: "person",
    resourceId: persona.personId,
  });
  redirect(personaHome(persona.kind));
}

// Clears the persona cookie and redirects to the picker. Audits with
// the current persona as actor so the trail records who left the seat.
export async function switchPersona(): Promise<void> {
  const persona = await getCurrentPersona();
  await clearCurrentPersona();
  if (persona) {
    const services = await getServices();
    await services.audit.emit(services.db, {
      actorPersonId: persona.personId,
      action: "session.persona_cleared",
      resourceKind: "person",
      resourceId: persona.personId,
    });
  }
  redirect("/");
}
