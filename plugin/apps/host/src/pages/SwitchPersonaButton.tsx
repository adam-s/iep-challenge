"use client";

import { useCallback, useState, useTransition, type ReactElement } from "react";
import { Button } from "@plugin/ui";
import { setPersonaCookieAction } from "../../app/actions";

interface Props {
  readonly personaId: string;
  readonly disabled?: boolean;
}

export function SwitchPersonaButton(props: Props): ReactElement {
  const { personaId, disabled } = props;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onClick = useCallback((): void => {
    setError(null);
    startTransition(async () => {
      const result = await setPersonaCookieAction(personaId);
      if (!result.ok) {
        setError(result.error ?? "set failed");
        return;
      }
      if (typeof window !== "undefined") {
        window.location.reload();
      }
    });
  }, [personaId]);

  const isCurrent = disabled === true;
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        variant="outline"
        size="sm"
        onClick={onClick}
        disabled={isCurrent || pending}
        loading={pending && !isCurrent}
        data-action="switch-persona"
        data-persona-id={personaId}
        // "Current" repurposes the button as a selected-indicator;
        // override the neutral outline to accent border + ink color
        // so the active persona reads as selected.
        style={
          isCurrent
            ? { borderColor: "var(--ui-accent)", color: "var(--ui-accent)" }
            : undefined
        }
      >
        {isCurrent ? "Current" : "Switch"}
      </Button>
      {error !== null && (
        <span
          data-switch-error
          className="text-xs text-warn"
          
        >
          ✗ {error}
        </span>
      )}
    </span>
  );
}
