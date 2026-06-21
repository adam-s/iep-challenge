import {
  ACTS,
  type ActName,
  type IntentOf,
  type SubjectRequired,
} from "@iep/domain/acts";

// Typed companion to <ActButton> / <ActLink> for call sites that need
// custom button styling (persona-shell-accent submit, etc.) and can't
// adopt the generic Button primitive. Returns the data-* attribute
// object so callers spread it onto their own <button> or <a>:
//
//   <button {...actAttrs("observation.log")} className="…shell-accent…">
//     Log
//   </button>
//
// The act-name is constrained to keys of ACTS at compile time, so a
// typo (`observation.lgo`, `reed.capture`) fails tsc rather than the
// 30-second Playwright timeout that "data-act selector missing" used
// to produce. Intent is constrained per-act through IntentOf<A>.
// subjectId is required (not optional) for acts whose registry entry
// declares `requiresSubject: true` — eliminates the "I forgot the
// subject" bug class for pwn.send, evaluation.transition, etc.
//
// Production builds strip data-act/data-intent/data-subject via
// next.config.ts's reactRemoveProperties — these helpers ship zero
// bytes to families.

type RequireIntent<A extends ActName> = IntentOf<A> extends never
  ? { intent?: undefined }
  : { intent: IntentOf<A> };

type RequireSubject<A extends ActName> = SubjectRequired<A> extends true
  ? { subjectId: string }
  : { subjectId?: string };

export type ActAttrsOptions<A extends ActName> = RequireSubject<A> &
  RequireIntent<A>;

// Returns the attribute object. Caller spreads onto the element.
// The rest-tuple makes opts required when the act's registry entry
// declares requiresSubject: true (so `actAttrs("pwn.send")` is a TS
// error — missing the PWN id) and optional otherwise.
export function actAttrs<A extends ActName>(
  act: A,
  ...args: SubjectRequired<A> extends true
    ? [opts: ActAttrsOptions<A>]
    : [opts?: ActAttrsOptions<A>]
): {
  "data-act": A;
  "data-intent"?: string;
  "data-subject"?: string;
} {
  const [opts] = args;
  // Defense in depth — the type system catches a literal typo, this
  // catches a dynamic call site (`actAttrs(name as ActName)` from
  // user input).
  if (!(act in ACTS)) {
    throw new Error(
      `Unknown act "${String(act)}" — add it to @iep/domain/acts.`,
    );
  }
  const out: { "data-act": A; "data-intent"?: string; "data-subject"?: string } =
    { "data-act": act };
  if (opts?.intent !== undefined) out["data-intent"] = opts.intent;
  if (opts?.subjectId !== undefined) out["data-subject"] = opts.subjectId;
  return out;
}
