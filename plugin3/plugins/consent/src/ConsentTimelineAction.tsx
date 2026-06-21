/**
 * ConsentTimelineAction — the §300.300 parent-consent action surface, contributed
 * into the caseload State-timeline tab (so status and action live in one place).
 * Staff REQUEST consent (purpose + summary, in the consistent FormDialog modal);
 * the parent GRANTS / REFUSES a pending request, or REVOKES a granted one. Reads
 * the matter id from the route, so it needs no props from the host. The server is
 * the authoritative gate; the buttons are affordances (staff request, family
 * respond). Realtime keeps both roles' views in sync (useConsents → CONSENT_TOPIC).
 */
import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { Check, Send, X } from "lucide-react";
import {
  Button,
  Field,
  FormDialog,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@keystone/ui";
import { CONSENT_PURPOSES, type ConsentPurpose } from "@keystone/plugin-consent-common";
import { useConsents, type RequestArgs } from "./useConsents.js";

const humanPurpose = (p: string): string => p.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/** Staff: request consent — purpose + summary in the shared FormDialog. */
function RequestConsentDialog(props: { readonly submitting: boolean; readonly onSubmit: (args: RequestArgs, done: () => void) => void }) {
  const [open, setOpen] = useState(false);
  const [purpose, setPurpose] = useState<ConsentPurpose>("initial_evaluation");
  const [summary, setSummary] = useState("");

  const reset = (): void => {
    setPurpose("initial_evaluation");
    setSummary("");
  };

  const submit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const trimmed = summary.trim();
    if (trimmed === "") return;
    props.onSubmit({ purpose, summary: trimmed }, () => {
      setOpen(false);
      reset();
    });
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
      trigger={
        <Button size="sm" variant="outline" className="w-full">
          <Send className="size-4" aria-hidden />
          Request consent
        </Button>
      }
      title="Request parent consent"
      description="Ask the parent to consent. They'll grant or refuse it."
      className="max-w-md"
      onSubmit={submit}
      saveLabel="Send request"
      submitting={props.submitting}
    >
      <div className="grid gap-4">
        <Field label="Purpose" required>
          <Select value={purpose} onValueChange={(v) => setPurpose(v as ConsentPurpose)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CONSENT_PURPOSES.map((p) => (
                <SelectItem key={p} value={p}>
                  {humanPurpose(p)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="What you're asking for" required>
          <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="e.g. Consent to evaluate Ada in reading and math." rows={3} autoFocus />
        </Field>
      </div>
    </FormDialog>
  );
}

/**
 * The consent ACTIONS for the Change-tab side rail — buttons only. The family
 * responds to the open request (or revokes a granted one); staff can request. The
 * status/summary live on the Change timeline, so we don't reprint them here.
 */
function ConsentPanel({ matterId }: { readonly matterId: string }) {
  const { consents, request, grant, refuse, revoke, canRequest, canRespond } = useConsents(matterId);
  const rows = consents.data ?? [];
  const busy = grant.isPending || refuse.isPending || revoke.isPending;
  const pending = rows.find((c) => c.state === "requested");
  const granted = rows.find((c) => c.state === "granted");

  const respond =
    canRespond && pending !== undefined ? (
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => grant.mutate({ workflowId: pending.id })}>
          <Check className="size-4" aria-hidden />
          Grant
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => refuse.mutate({ workflowId: pending.id })}>
          <X className="size-4" aria-hidden />
          Refuse
        </Button>
      </div>
    ) : canRespond && granted !== undefined ? (
      <Button size="sm" variant="ghost" className="justify-self-start text-muted-foreground" disabled={busy} onClick={() => revoke.mutate({ workflowId: granted.id })}>
        Revoke consent
      </Button>
    ) : null;

  const requestBtn = canRequest ? <RequestConsentDialog submitting={request.isPending} onSubmit={(args, done) => request.mutate(args, { onSuccess: done })} /> : null;

  // Nothing for this persona to do — render nothing.
  if (respond === null && requestBtn === null) return null;
  return (
    <div className="grid gap-2.5">
      {respond}
      {requestBtn}
    </div>
  );
}

export function ConsentTimelineAction() {
  const { matterId } = useParams<{ matterId: string }>();
  if (matterId === undefined) return null;
  return <ConsentPanel matterId={matterId} />;
}
