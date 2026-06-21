import type { PersonaKind } from "@iep/domain/rights";
import { z } from "zod";
import { getServices } from "../../../../lib/composition";
import {
  clearCurrentPersona,
  getCurrentPersona,
  setCurrentPersona,
} from "../../../../lib/persona";
import { personaHome } from "../../../../lib/persona-home";

const BodySchema = z.object({ personId: z.string().uuid() });

// Record-with-satisfies pattern: adding a new variant to PersonaKind
// without updating this map is a TS error, unlike a plain string[]
// where the value-set silently drifts.
const PERSONA_KIND_SET = {
  teacher: true,
  case_manager: true,
  specialist: true,
  administrator: true,
  guardian: true,
  auditor: true,
} as const satisfies Record<PersonaKind, true>;

function isPersonaKind(s: string): s is PersonaKind {
  return s in PERSONA_KIND_SET;
}

// GET handler with side effects — sets the iep_persona cookie and
// 302-redirects to `to`. Used by the control-room dashboard's preview
// iframes so they can render the persona's authenticated view
// without the user manually clicking through the picker. The POST
// handler below remains the canonical client-side path.
//
// Accepts either `personId` (exact person UUID) or `personaKind` (one
// of the PersonaKind values). The control-room preview uses the kind
// form because the seeded fixture IDs aren't stable across DB
// re-seeds — looking up by role assignment is.
//
// Dev-only convenience: NODE_ENV must not be 'production'. A
// CSRF-safe production version would require a one-shot token.
export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return new Response("Not available in production", { status: 404 });
  }
  const url = new URL(req.url);
  const personIdParam = url.searchParams.get("personId");
  const personaKindParam = url.searchParams.get("personaKind");
  const to = url.searchParams.get("to") ?? "/";
  // startsWith("/") alone accepts protocol-relative URLs like
  // "//evil.com/x", which new URL() resolves to a foreign origin —
  // an open redirect. Parse against the request origin and reject any
  // resolved URL that doesn't share the same origin.
  let resolved: URL;
  try {
    resolved = new URL(to, url.origin);
  } catch {
    return Response.json({ error: "invalid to" }, { status: 400 });
  }
  if (resolved.origin !== url.origin) {
    return Response.json(
      { error: "to must be same-origin" },
      { status: 400 },
    );
  }

  const services = await getServices();

  // Resolve to a personId: prefer the explicit personId, otherwise
  // pick the first active role assignment matching personaKind.
  let resolvedPersonId: string | null = null;
  if (personIdParam) {
    if (!/^[0-9a-fA-F-]{36}$/.test(personIdParam)) {
      return Response.json({ error: "invalid personId" }, { status: 400 });
    }
    resolvedPersonId = personIdParam;
  } else if (personaKindParam) {
    if (!isPersonaKind(personaKindParam)) {
      return Response.json({ error: "invalid personaKind" }, { status: 400 });
    }
    const grants = await services.roleGrants.list(services.db, {
      activeOnly: true,
    });
    const match = grants.find((g) => g.role === personaKindParam);
    if (!match) {
      return Response.json(
        { error: `no active person with role ${personaKindParam}` },
        { status: 404 },
      );
    }
    resolvedPersonId = match.personId;
  } else {
    return Response.json(
      { error: "personId or personaKind required" },
      { status: 400 },
    );
  }

  const persona = await services.rights.loadActingPersona(
    services.db,
    resolvedPersonId,
  );
  if (!persona) {
    return Response.json({ error: "no active role" }, { status: 400 });
  }
  await setCurrentPersona(resolvedPersonId);
  // Audit the session change. The POST handler already does this for
  // the client-side picker path; the GET handler used to skip it,
  // creating an unaudited write whenever a preview iframe (or any
  // other GET-driven sign-in) ran. Mirror the same event shape so the
  // audit log doesn't need to know which entry point set the cookie.
  await services.audit.emit(services.db, {
    actorPersonId: persona.personId,
    action: "session.persona_set",
    resourceKind: "person",
    resourceId: persona.personId,
  });
  return Response.redirect(resolved.toString(), 302);
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "invalid body" }, { status: 400 });
  }
  const services = await getServices();
  // Re-verify the personId actually maps to a person with an active
  // role — refuses to set a cookie for someone who can't act anyway.
  const persona = await services.rights.loadActingPersona(
    services.db,
    parsed.data.personId,
  );
  if (!persona) {
    return Response.json({ error: "no active role" }, { status: 400 });
  }
  await setCurrentPersona(parsed.data.personId);
  // Audit the session change. Actor is the persona claiming the
  // session; resource is themselves. Not transactional with the cookie
  // write — the cookie is set in the response header by next/headers,
  // not in the DB. If audit fails, the operator is still signed in.
  await services.audit.emit(services.db, {
    actorPersonId: persona.personId,
    action: "session.persona_set",
    resourceKind: "person",
    resourceId: persona.personId,
  });
  return Response.json({ ok: true, home: personaHome(persona.kind) });
}

export async function DELETE() {
  // Capture who's being cleared so the audit row is attributable. If
  // there's no current persona (cookie was tampered with), skip audit;
  // we have no actor identity to record.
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
  return Response.json({ ok: true });
}
