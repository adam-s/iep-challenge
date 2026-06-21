import type { ReactNode } from "react";

// Shared composer for thread-detail surfaces (parent + every staff
// persona). Plain HTML form posting to a server-action prop; no client
// JS required, so the composer survives without React hydration on the
// transcript surface. The form ships a hidden `threadId` carrying the
// audience-resolution key the server-side gate enforces.
//
// Voice is fully parameterized. The five persona-specific composers
// previously inlined four copies of the same shape and differed only
// in eyebrow / placeholder / submit-label / helper-paragraph copy;
// this primitive carries the shape and the call site brings the voice.
//
// Optional surfaces:
//   - `helper`: family-side renders a short paragraph under the eyebrow
//     (recipient name + plain-language reassurance); staff surfaces
//     don't use it and pass nothing.
//   - `descriptor`: staff surfaces show a right-aligned monospace
//     descriptor (student name or audience descriptor) in the header
//     strip; the family surface doesn't have one.
//
// Sticky-bottom on wider screens so the user can scroll the transcript
// without losing their draft space — the messaging spec calls this
// out as an "if practical" affordance and the body of a thread is
// short enough to make it natural.

export interface MessageComposerVoice {
  /** Linear-accent eyebrow above the textarea (e.g. "Reply to the family"). */
  eyebrow: string;
  /** Placeholder text inside the textarea. */
  placeholder: string;
  /** Submit button label (e.g. "Send to the team"). */
  submit: string;
  /**
   * Optional muted helper paragraph rendered under the eyebrow in the
   * header strip. Family-side uses this for plain-language reassurance;
   * staff surfaces leave it undefined.
   */
  helper?: ReactNode;
}

export interface MessageComposerProps {
  /** Thread ID carried as a hidden input — the audience-gate key. */
  threadId: string;
  /** Server action this form POSTs to (returned by createSendMessageAction). */
  action: (formData: FormData) => Promise<void>;
  /** Voice strings — eyebrow / placeholder / submit-label / optional helper. */
  voice: MessageComposerVoice;
  /**
   * Optional right-aligned descriptor in the header strip. Staff
   * surfaces use this for the student name or audience descriptor;
   * the family surface omits it.
   */
  descriptor?: string;
  /** Truthy after a successful send round-trips back via ?sent=1. */
  sent?: boolean;
  /** Server-action error surfaced via ?error=… in the URL. */
  error?: string | null;
  /**
   * Optional muted footer text when neither `error` nor `sent` is set.
   * Defaults to a sensible "max 4,000 characters" line. Pass an empty
   * string to suppress.
   */
  idleFooter?: ReactNode;
}

const DEFAULT_IDLE_FOOTER = "Max 4,000 characters. The audit log captures every send.";

export function MessageComposer({
  threadId,
  action,
  voice,
  descriptor,
  sent = false,
  error = null,
  idleFooter = DEFAULT_IDLE_FOOTER,
}: MessageComposerProps) {
  // Stable id per threadId so multiple composers on a page (today: never;
  // tomorrow: maybe a quoted-reply spawn surface) keep their label
  // associations distinct.
  const textareaId = `composer-body-${threadId}`;
  return (
    <section
      className="mt-6 md:sticky md:bottom-3"
      data-shows="thread-composer"
    >
      <form
        action={action}
        className="overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <input type="hidden" name="threadId" value={threadId} />
        <div
          className="px-4 py-2.5"
          style={{
            background: "#fafaff",
            borderBottom: "1px solid var(--shell-hairline)",
          }}
        >
          <div className="flex items-baseline justify-between gap-3">
            <div
              className="text-[10px] font-medium uppercase tracking-[0.16em]"
              style={{ color: "var(--shell-accent)" }}
            >
              {voice.eyebrow}
            </div>
            {descriptor ? (
              <div
                className="font-mono text-[10px] uppercase tracking-[0.12em]"
                style={{ color: "var(--shell-muted)" }}
              >
                {descriptor}
              </div>
            ) : null}
          </div>
          {voice.helper ? (
            <p
              className="mt-1 text-xs leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              {voice.helper}
            </p>
          ) : null}
        </div>
        <label htmlFor={textareaId} className="sr-only">
          {voice.eyebrow}
        </label>
        <textarea
          id={textareaId}
          name="body"
          required
          minLength={1}
          maxLength={4000}
          rows={4}
          placeholder={voice.placeholder}
          className="block w-full resize-y border-0 px-4 py-3.5 text-sm leading-relaxed focus:outline-none focus:ring-0"
          style={{
            background: "white",
            color: "var(--shell-ink)",
          }}
        />
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
          style={{
            background: "#fafaff",
            borderTop: "1px solid var(--shell-hairline)",
          }}
        >
          <div
            className="text-[11px] leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {error ? (
              <span style={{ color: "#b91c1c" }}>
                Send failed: {error}
              </span>
            ) : sent ? (
              <span style={{ color: "var(--shell-accent)" }}>
                Reply sent.
              </span>
            ) : (
              <span>{idleFooter}</span>
            )}
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-medium"
            style={{
              background: "var(--shell-accent)",
              color: "white",
            }}
          >
            {voice.submit}
          </button>
        </div>
      </form>
    </section>
  );
}
