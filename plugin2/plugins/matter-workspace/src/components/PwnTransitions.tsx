"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Button, Text, type ButtonVariant } from "@plugin/ui";
import type { DocumentSummary } from "../mockData.js";
import { advancePwnState } from "../actions.js";
import styles from "./PwnTransitions.module.css";

 
export type PwnTransitionEvent =
  | "SEND"
  | "ACKNOWLEDGE"
  | "OBJECT"
  | "VOID";

export interface PwnEventGate {
  readonly event: PwnTransitionEvent;
  readonly allowed: boolean;
  readonly reason: string | null;
}

interface PwnTransitionsProps {
  readonly document: DocumentSummary;
  readonly gates: readonly PwnEventGate[];
}

interface Transition {
  readonly event: PwnTransitionEvent;
  readonly label: string;
  readonly variant: ButtonVariant;
  readonly hint: string;
}

// Keyed by PWN machine state (post Phase 1c: doc.state stores the
// machine vocabulary directly). Unknown states map to [].
const TRANSITIONS_BY_STATE: Readonly<Record<string, readonly Transition[]>> = {
  drafted: [
    {
      event: "SEND",
      label: "Send to recipient",
      variant: "primary" as ButtonVariant,
      hint: "Delivers the PWN to recipient(s) and starts the response window.",
    },
    {
      event: "VOID",
      label: "Void",
      variant: "danger" as ButtonVariant,
      hint: "Mark this PWN as voided. Cannot be sent or signed after.",
    },
  ],
  sent: [
    {
      event: "ACKNOWLEDGE",
      label: "Mark acknowledged",
      variant: "primary" as ButtonVariant,
      hint:
        "Record that the recipient acknowledged receipt. (Real impl: triggered by recipient's signature/return.)",
    },
    {
      // §300.503-adjacent: parents can object without rejecting the
      // document itself. The handler also writes an
      // iep.amendment_requested audit row against the active IEP.
      event: "OBJECT",
      label: "Object to this notice",
      variant: "secondary" as ButtonVariant,
      hint:
        "Disagree with what the district is proposing? Recording an objection alerts the case manager to open an amendment request.",
    },
    {
      event: "VOID",
      label: "Void",
      variant: "danger" as ButtonVariant,
      hint: "Mark this PWN as voided.",
    },
  ],
  acknowledged: [],
  objected: [],
  voided: [],
};

export function PwnTransitions(props: PwnTransitionsProps): ReactNode {
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const transitions = TRANSITIONS_BY_STATE[props.document.state] ?? [];

  if (transitions.length === 0) {
    return (
      <Text role="meta" as="p">
        <em>
          No transitions available — this PWN is in a terminal state
          ({props.document.state}).
        </em>
      </Text>
    );
  }

  function invoke(event: Transition["event"]) {
    setError(null);
    startTransition(async () => {
      const result = await advancePwnState(props.document.id, event);
      if (!result.ok) {
        setError(result.error ?? "Unknown error");
      }

    });
  }

  const gateByEvent = new Map(props.gates.map((g) => [g.event, g] as const));

  return (
    <div data-component="pwn-transitions" className={styles.root}>
      {transitions.map((t) => (
        <TransitionButton
          key={t.event}
          transition={t}
          gate={gateByEvent.get(t.event)}
          onClick={invoke}
        />
      ))}
      {error !== null && (
        <Text role="meta" as="p" color="var(--ui-danger)">
          {error}
        </Text>
      )}
    </div>
  );
}

function TransitionButton(props: {
  transition: Transition;
  gate: PwnEventGate | undefined;
  onClick: (event: Transition["event"]) => void;
}): ReactNode {

  

  const allowed = props.gate === undefined ? true : props.gate.allowed;
  const reason = props.gate?.reason ?? null;
  return (
    <div className={styles.row}>
      <Button
        variant={props.transition.variant}
        disabled={!allowed}
        onClick={() => props.onClick(props.transition.event)}
        data-act={`pwn.${props.transition.event.toLowerCase()}`}
      >
        {props.transition.label}
      </Button>
      <Text
        role="meta"
        as="span"
        color={allowed ? "var(--ui-muted)" : "var(--ui-warn)"}
      >
        {allowed ? props.transition.hint : (reason ?? "Not permitted for current persona")}
      </Text>
    </div>
  );
}
