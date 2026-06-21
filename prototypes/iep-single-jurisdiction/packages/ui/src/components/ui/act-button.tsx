"use client";

import * as React from "react";
import { type ActName, type IntentOf } from "@iep/domain/acts";
import { actAttrs, type ActAttrsOptions } from "./act-attrs";
import { Button, type ButtonProps } from "./button";

// ActButton labels a user-meaningful action affordance with structured
// data attributes the control-room engine can target. The same vocabulary
// of acts is shared by the domain (defines them in @iep/domain/acts), the
// UI (this file consumes the type to validate intents), and the control
// room (workflow JSON drives Playwright by act name).
//
// Rendered output:
//   <button data-act="iep.sign" data-intent="accept" data-subject="abc">
//
// Apps' next.config.ts strip these attributes in production via
// compiler.reactRemoveProperties — zero bytes shipped to families.
//
// Discipline: if you'd need a position word to name the action ("third
// button in the header"), don't label it. If the label IS the action
// ("sign-iep-accept"), do. Use plain <Button> for non-act buttons. Use
// actAttrs() directly when the call site has its own button styling.
//
// Both the typed prop shape (RequireIntent based on the registry's
// IntentOf<A>) and the runtime "unknown act" guard live in
// `actAttrs` — this wrapper just decorates the Button primitive.

type RequireIntent<A extends ActName> = IntentOf<A> extends never
  ? { intent?: undefined }
  : { intent: IntentOf<A> };

export type ActButtonProps<A extends ActName> = Omit<ButtonProps, "type"> & {
  act: A;
  // Stable identifier of the subject the act applies to (the IEP id, the
  // evaluation id, the role assignment id). Omit when the act has no
  // subject in scope (e.g. "evaluation.create" before the entity exists).
  subjectId?: string;
  type?: "button" | "submit" | "reset";
} & RequireIntent<A>;

export function ActButton<A extends ActName>({
  act,
  intent,
  subjectId,
  ...rest
}: ActButtonProps<A>) {
  return (
    <Button
      {...rest}
      {...actAttrs(act, { intent, subjectId } as ActAttrsOptions<A>)}
    />
  );
}
ActButton.displayName = "ActButton";
