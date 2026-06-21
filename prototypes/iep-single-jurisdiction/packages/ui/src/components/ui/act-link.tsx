"use client";

import { type ActName, type IntentOf } from "@iep/domain/acts";
import * as React from "react";
import { actAttrs, type ActAttrsOptions } from "./act-attrs";

// ActLink labels a navigation-style action affordance with the same
// structured data attributes ActButton applies to buttons. The
// rendered output is a plain anchor — no Slot composition, no
// Themes-Button wrap — so the data-act attribute is in the SSR HTML
// rather than appearing only after hydration. Use ActLink for
// row-click navigation (queue rows opening into a detail view);
// use ActButton when the affordance is a real button (form submits,
// transitions, in-page state changes).
//
// Rendered output:
//   <a data-act="pwn.open" data-subject="abc" href="/pwns/abc">…</a>
//
// Both the typed prop shape (RequireIntent based on the registry's
// IntentOf<A>) and the runtime "unknown act" guard live in
// `actAttrs` — this wrapper just decorates the anchor.

type RequireIntent<A extends ActName> = IntentOf<A> extends never
  ? { intent?: undefined }
  : { intent: IntentOf<A> };

export type ActLinkProps<A extends ActName> = Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
> & {
  act: A;
  href: string;
  /** Stable identifier of the subject the act applies to. Omit for
   *  acts whose subject isn't known at click time (rare for nav). */
  subjectId?: string;
} & RequireIntent<A>;

export const ActLink = React.forwardRef(function ActLink<A extends ActName>(
  { act, intent, subjectId, ...rest }: ActLinkProps<A>,
  ref: React.Ref<HTMLAnchorElement>,
) {
  return (
    <a
      ref={ref}
      {...actAttrs(act, { intent, subjectId } as ActAttrsOptions<A>)}
      {...rest}
    />
  );
}) as <A extends ActName>(
  props: ActLinkProps<A> & { ref?: React.Ref<HTMLAnchorElement> },
) => React.ReactElement;
