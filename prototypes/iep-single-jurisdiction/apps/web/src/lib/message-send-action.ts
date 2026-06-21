import { formDataToObject } from "@iep/data";
import { messageSentMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "./composition";
import { getCurrentPersona } from "./persona";

// Factory for thread-reply server actions (messaging-spec §9 "Composer
// + send path"). The thread-detail pages render a plain HTML form that
// POSTs into the action this factory returns; performMutation carries
// the parse + policy + audience + audit-emit pipeline through
// messageSentMutation.
//
// The five persona-specific actions (parent / case-manager / teacher /
// specialist / admin) previously inlined the same body and differed
// only in which paths to revalidate and where to redirect on
// success/failure. This factory takes those two pieces and folds the
// rest of the pipeline into one place — the audit ledger reads
// symmetrically (one `message.sent` verb, one communication_thread
// aggregate) because every persona's action runs the same
// performMutation call with the same mutation contract.
//
// The audience-gate inside services.messages.sendHumanMessage is the
// load-bearing refusal — persona-kind is NOT the gate. A teacher
// reassigned off a roster should not be able to reply to old plan-team
// threads they used to be part of; an admin's broad read scope does
// not by itself grant the right to post into every thread; a guardian
// whose RIGHT_HOLDER_OF edge ended cannot post on behalf of a child
// they no longer represent. The audience-resolution projection is the
// single check that decides; this factory does not duplicate it in JS.
//
// IMPORTANT (Next.js server-actions contract): the returned async
// function carries an inline `"use server"` directive as its first
// statement. The factory itself is a plain module export — not marked
// `"use server"` — because a `"use server"` file's exports must be
// async server actions, not function factories. The inline directive
// on the returned function is the supported way to declare a closure
// as a server action.

export interface CreateSendMessageActionOptions {
  /**
   * Paths to revalidate after a successful send beyond the thread
   * detail itself. Typically the persona-scoped inbox (recency reorder
   * + unread badge refresh) and the persona home (any "needs reply"
   * banner picks up the write). The thread detail is revalidated
   * automatically against the URL returned by `redirectTo`.
   */
  revalidatePaths: string[];
  /**
   * Builds the URL to redirect to. Called with the resolved threadId.
   * On failure the factory appends `?error=…`; on success it appends
   * `?sent=1`. The factory also revalidates this path (the thread
   * detail) before redirecting.
   */
  redirectTo: (threadId: string) => string;
}

export function createSendMessageAction(
  options: CreateSendMessageActionOptions,
): (formData: FormData) => Promise<void> {
  return async function sendMessageAction(formData: FormData): Promise<void> {
    "use server";
    const persona = await getCurrentPersona();
    if (!persona) redirect("/");

    const services = await getServices();
    const raw = formDataToObject(formData);
    const threadId = typeof raw.threadId === "string" ? raw.threadId : "";

    const result = await performMutation({
      persona,
      services,
      rawInput: raw,
      mutation: messageSentMutation,
    });

    const target = options.redirectTo(threadId);

    if (!result.ok) {
      redirect(`${target}?error=${encodeURIComponent(result.error)}`);
    }

    // Always revalidate the thread detail itself — every persona's
    // surface needs the new message reflected in the transcript on
    // the next render. The caller's revalidatePaths covers the inbox
    // + home (anything else that doesn't depend on threadId).
    revalidatePath(target);
    for (const path of options.revalidatePaths) {
      revalidatePath(path);
    }
    redirect(`${target}?sent=1`);
  };
}
