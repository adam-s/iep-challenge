/**
 * FieldRow / ToggleRow — the two settings-row archetypes (lifted from the
 * design-system's settings page). Drop them inside a flush Card
 * (`className="gap-0 py-0 overflow-hidden"`) to get a sectioned settings list:
 *
 *   <Section label="Notifications">
 *     <Card className="gap-0 overflow-hidden py-0">
 *       <ToggleRow label="…" checked={…} onCheckedChange={…} />
 *       <FieldRow label="…" value="…" action={<Button …/>} />
 *     </Card>
 *   </Section>
 *
 * Rows divide themselves with a hairline; the last row has none. Label is muted,
 * value/control carries the meaning.
 */
import { useId, type ReactNode } from "react";
import { Switch } from "../components/ui/switch.js";
import { Label } from "../components/ui/label.js";

/** A read row: label · value · an optional trailing action (e.g. an Edit button). */
export function FieldRow(props: { readonly label: ReactNode; readonly value: ReactNode; readonly action?: ReactNode }) {
  return (
    <div data-component="field-row" className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm [&:not(:last-child)]:border-b">
      <span className="w-full text-muted-foreground sm:w-44 sm:shrink-0">{props.label}</span>
      <span className="min-w-0 flex-1 text-foreground">{props.value}</span>
      {props.action != null ? <div className="shrink-0">{props.action}</div> : null}
    </div>
  );
}

/** A toggle row: label + optional description · Switch. */
export function ToggleRow(props: {
  readonly label: ReactNode;
  readonly description?: ReactNode;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  readonly disabled?: boolean;
}) {
  const id = useId();
  return (
    <div data-component="toggle-row" className="flex items-center justify-between gap-4 px-4 py-3 [&:not(:last-child)]:border-b">
      <div className="grid gap-0.5">
        <Label htmlFor={id} className="text-sm font-normal text-foreground">{props.label}</Label>
        {props.description != null ? <span className="text-xs text-muted-foreground">{props.description}</span> : null}
      </div>
      <Switch id={id} checked={props.checked} onCheckedChange={props.onCheckedChange} disabled={props.disabled ?? false} />
    </div>
  );
}
