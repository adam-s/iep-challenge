"use server";

// District-announcement composer write path. Mirrors the §504 plan-new
// action shape: form posts as FormData; the action merges the simple
// fields with the audience-kinds list (carried via a `payloadJson`
// hidden input so the audience picker's React state survives the POST
// without serializing N separate checkbox values), materializes a fresh
// district_announcement thread, posts the body as a human-origin
// message, and redirects into the new thread.
//
// Two service calls, one transactional intent:
//   1. services.messages.ensureDistrictAnnouncementThread — creates the
//      thread row + materializes the audience projection (every active
//      persona of the chosen kinds + the author).
//   2. performMutation(messageSentMutation) — writes the body as a
//      human-origin message and emits the `message.sent` audit row.
//      Re-uses the existing message-sent mutation rather than carving
//      a new one — the audit shape is identical (one row per send,
//      regardless of thread kind), and the audience-gate inside
//      sendHumanMessage now sees the author in the freshly-materialized
//      projection.
//
// Author display: the createdByPersonId on the thread row carries the
// administrator's personId, so the admin inbox shows them as the
// thread creator. The audience-resolution row for the author also has
// basis = "system" — the persona-kind cohort isn't expressible as an
// edge predicate, so every district_announcement audience entry uses
// the floor sentinel.
//
// Validation floor:
//   - audienceKinds: ≥ 1 persona kind selected
//   - subject: optional, ≤ 200 chars (truncated upstream by the form)
//   - body: 1..4000 chars (same floor messageSentMutation enforces)
//
// On success: redirect to /admin/messages/{newThreadId}. On failure
// (zero audience kinds, body too long, audience gate refused): return
// a typed state object the form module's useActionState renders inline.

import { formDataToObject } from "@iep/data";
import { messageSentMutation, performMutation } from "@iep/services";
import type { PersonaKind } from "@iep/domain/rights";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export type SendAnnouncementState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

// PersonaKind values the audience picker may include. The composer's
// checkboxes are the source of truth for the user-facing choice set;
// this list is the server-side floor that refuses an unexpected kind
// (e.g. "auditor", which holds no read access to a parent_cm thread
// and shouldn't be a district-announcement target either).
const ALLOWED_AUDIENCE_KINDS: ReadonlySet<PersonaKind> = new Set([
  "guardian",
  "teacher",
  "specialist",
  "case_manager",
]);

const MAX_SUBJECT_LEN = 200;

export async function sendAnnouncementAction(
  _prev: SendAnnouncementState,
  formData: FormData,
): Promise<SendAnnouncementState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona." };
  if (persona.kind !== "administrator") {
    return {
      ok: false,
      error: "Only an administrator can author a district announcement.",
    };
  }

  const services = await getServices();
  const raw = formDataToObject(formData);

  // Audience kinds arrive as a JSON-encoded array on `audienceKindsJson`
  // — the picker is a React-controlled multi-checkbox, and a hidden
  // JSON field is the cleanest way to serialize the selection without
  // relying on N individual form fields (which would fall over the
  // moment a stray empty value is included).
  const rawKinds = formData.get("audienceKindsJson");
  let audienceKinds: PersonaKind[] = [];
  if (typeof rawKinds === "string" && rawKinds.length > 0) {
    try {
      const parsed: unknown = JSON.parse(rawKinds);
      if (Array.isArray(parsed)) {
        audienceKinds = parsed.filter(
          (k): k is PersonaKind =>
            typeof k === "string" &&
            ALLOWED_AUDIENCE_KINDS.has(k as PersonaKind),
        );
      }
    } catch {
      return {
        ok: false,
        error: "Audience selection was malformed — please retry.",
      };
    }
  }
  if (audienceKinds.length === 0) {
    return {
      ok: false,
      error: "Choose at least one audience for the announcement.",
    };
  }

  const subjectRaw = typeof raw.subject === "string" ? raw.subject.trim() : "";
  const subject = subjectRaw.slice(0, MAX_SUBJECT_LEN);
  const body = typeof raw.body === "string" ? raw.body : "";

  // 1. Materialize the thread. The helper refuses an empty-cohort
  //    selector at the server-side floor; the guard above also catches
  //    it but the helper's throw is the absolute floor.
  let threadId: string;
  try {
    const thread = await services.messages.ensureDistrictAnnouncementThread(
      services.db,
      {
        audienceKinds,
        actingPersonId: persona.personId,
      },
    );
    threadId = thread.id;
  } catch (err) {
    return {
      ok: false,
      error: (err as Error).message,
    };
  }

  // 2. Compose the message body. When the admin filled in a subject
  //    we prepend it on the first line as "Subject: …" — the schema
  //    doesn't carry a separate subject column, so the line becomes
  //    part of the body. The body cap (4000 chars) is enforced by
  //    messageSentMutation's zod schema after this prefix is added.
  const composedBody = subject ? `Subject: ${subject}\n\n${body}` : body;

  const result = await performMutation({
    persona,
    services,
    rawInput: { threadId, body: composedBody },
    mutation: messageSentMutation,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  // 3. Revalidate the inbox + the new thread detail, then redirect
  //    into the thread the admin just authored.
  revalidatePath("/admin/messages");
  revalidatePath(`/admin/messages/${threadId}`);
  redirect(`/admin/messages/${threadId}?sent=1`);
}
