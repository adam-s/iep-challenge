/**
 * EvaluationTimelineAction — the §300.301–306 evaluation surface, contributed into
 * the caseload State-timeline tab (status + action in one place, like consent).
 * The status (a StatusPill) shows to EVERYONE; the action shows only to the role
 * whose turn it is, and everyone else sees a "waiting on X" line:
 *   - Case manager drives: propose · start/skip REED · complete REED / no-more-data
 *     · hand off · withdraw.
 *   - Evaluator submits the report (at `testing`).
 *   - Parent consent is REUSED from the consent plugin — at `consent_pending` the
 *     parent grants on the Parent-consent card; staff then confirm here
 *     (consentGranted / consentRefused). No duplicate consent UI.
 * Reads matterId from the route; the server is the authoritative gate.
 */
import { useState, type FormEvent, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { Check, FlaskConical, Send, X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Field,
  FormDialog,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Text,
  Textarea,
} from "@keystone/ui";
import { EVALUATION_KINDS, type EvaluationKind, type EvaluationState, type EvaluationView } from "@keystone/plugin-evaluation-common";
import { useEvaluations } from "./useEvaluations.js";

const humanKind = (k: string): string => k.replace(/^\w/, (c) => c.toUpperCase());

const TERMINAL: ReadonlySet<EvaluationState> = new Set(["eligibility_handoff", "no_additional_data_needed", "consent_refused", "withdrawn"]);

/** Case manager: propose an evaluation — type + reason. */
function ProposeDialog(props: { readonly submitting: boolean; readonly onSubmit: (v: { kind: EvaluationKind; summary: string }, done: () => void) => void }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<EvaluationKind>("initial");
  const [summary, setSummary] = useState("");
  const reset = (): void => {
    setKind("initial");
    setSummary("");
  };
  const submit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const s = summary.trim();
    if (s === "") return;
    props.onSubmit({ kind, summary: s }, () => {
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
          <FlaskConical className="size-4" aria-hidden />
          Propose evaluation
        </Button>
      }
      title="Propose an evaluation"
      description="Start the §300.301 evaluation process for this student."
      className="max-w-md"
      onSubmit={submit}
      saveLabel="Propose"
      submitting={props.submitting}
    >
      <div className="grid gap-4">
        <Field label="Type" required>
          <Select value={kind} onValueChange={(v) => setKind(v as EvaluationKind)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EVALUATION_KINDS.map((k) => (
                <SelectItem key={k} value={k}>
                  {humanKind(k)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Why this evaluation?" required>
          <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="e.g. Parent referral; concerns in reading and written expression." rows={3} autoFocus />
        </Field>
      </div>
    </FormDialog>
  );
}

/** A single-note modal — used for "Complete REED" and "No additional data needed" and the report. */
function NoteDialog(props: {
  readonly trigger: ReactNode;
  readonly title: string;
  readonly description: string;
  readonly fieldLabel: string;
  readonly saveLabel: string;
  readonly submitting: boolean;
  readonly onSubmit: (note: string, done: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const submit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    props.onSubmit(note.trim(), () => {
      setOpen(false);
      setNote("");
    });
  };
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setNote("");
      }}
      trigger={props.trigger}
      title={props.title}
      description={props.description}
      className="max-w-md"
      onSubmit={submit}
      saveLabel={props.saveLabel}
      submitting={props.submitting}
    >
      <Field label={props.fieldLabel}>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} autoFocus />
      </Field>
    </FormDialog>
  );
}

/** The state-specific, role-gated action row (the "whose turn" logic). */
function StageActions({ ev }: { readonly ev: EvaluationView }) {
  const { startReed, skipReed, completeReed, determineNoMoreData, consentGranted, consentRefused, submitReport, handOff, withdraw, canManage, canReport } = useEvaluations(ev.matterId);
  const busy =
    startReed.isPending || skipReed.isPending || completeReed.isPending || determineNoMoreData.isPending || consentGranted.isPending || consentRefused.isPending || submitReport.isPending || handOff.isPending || withdraw.isPending;
  const id = ev.id;
  const waiting = (msg: string): ReactNode => <Text tone="muted">{msg}</Text>;

  // Every action is a FULL-WIDTH button, stacked — the primary (forward) step on top,
  // the alternative below (a real fork: do REED / skip it, complete / no-more-data,
  // consent received / refused). Matches the rail's other full-width buttons (Request
  // consent, Sign) instead of cramming two buttons onto one row.
  let primary: ReactNode = null;
  switch (ev.state) {
    case "proposed":
      primary = canManage ? (
        <>
          <Button size="sm" className="w-full" disabled={busy} onClick={() => startReed.mutate({ workflowId: id })}>
            Start REED
          </Button>
          {ev.kind === "initial" ? (
            <Button size="sm" variant="outline" className="w-full" disabled={busy} onClick={() => skipReed.mutate({ workflowId: id })}>
              Skip REED
            </Button>
          ) : null}
        </>
      ) : (
        waiting("Awaiting the team's review.")
      );
      break;
    case "reed_in_progress":
      primary = canManage ? (
        <>
          <NoteDialog
            trigger={<Button size="sm" className="w-full" disabled={busy}>Complete REED</Button>}
            title="Complete the REED"
            description="Conclude the review of existing data and move to parent consent."
            fieldLabel="REED note (optional)"
            saveLabel="Complete REED"
            submitting={completeReed.isPending}
            onSubmit={(note, done) => completeReed.mutate({ workflowId: id, ...(note !== "" ? { note } : {}) }, { onSuccess: done })}
          />
          <NoteDialog
            trigger={<Button size="sm" variant="outline" className="w-full" disabled={busy}>No additional data needed</Button>}
            title="No additional data needed"
            description="§300.305(d): existing data is sufficient — close the evaluation without testing."
            fieldLabel="Justification (optional)"
            saveLabel="Confirm"
            submitting={determineNoMoreData.isPending}
            onSubmit={(note, done) => determineNoMoreData.mutate({ workflowId: id, ...(note !== "" ? { note } : {}) }, { onSuccess: done })}
          />
        </>
      ) : (
        waiting("Review of existing data is underway.")
      );
      break;
    case "consent_pending":
      primary = canManage ? (
        <>
          <Text tone="muted">The parent grants consent on the Parent-consent card. Once they have, confirm here.</Text>
          <Button size="sm" className="w-full" disabled={busy} onClick={() => consentGranted.mutate({ workflowId: id })}>
            <Check className="size-4" aria-hidden />
            Consent received — begin assessment
          </Button>
          <Button size="sm" variant="outline" className="w-full" disabled={busy} onClick={() => consentRefused.mutate({ workflowId: id })}>
            <X className="size-4" aria-hidden />
            Consent refused
          </Button>
        </>
      ) : (
        waiting("Your consent to evaluate is needed — use the Parent-consent card above.")
      );
      break;
    case "testing":
      primary = canReport ? (
        <NoteDialog
          trigger={
            <Button size="sm" className="w-full" disabled={busy}>
              <Send className="size-4" aria-hidden />
              Submit report
            </Button>
          }
          title="Submit the evaluation report"
          description="Record the assessment findings. The team reviews this for eligibility."
          fieldLabel="Report summary"
          saveLabel="Submit report"
          submitting={submitReport.isPending}
          onSubmit={(note, done) => submitReport.mutate({ workflowId: id, ...(note !== "" ? { summary: note } : {}) }, { onSuccess: done })}
        />
      ) : (
        waiting("Assessment in progress.")
      );
      break;
    case "report_ready":
      primary = canManage ? (
        <Button size="sm" className="w-full" disabled={busy} onClick={() => handOff.mutate({ workflowId: id })}>
          Hand off to eligibility
        </Button>
      ) : (
        waiting("Report submitted — awaiting eligibility hand-off.")
      );
      break;
    default:
      primary = null; // terminal — status only
  }

  // Withdraw is a real button — full-width like the rest, but a subdued destructive
  // OUTLINE (red, not filled) so it reads as the "exit" without competing with the
  // forward step. Separated by a hairline so it's clearly not another forward action.
  const canWithdraw = canManage && !TERMINAL.has(ev.state);
  return (
    <div className="grid gap-2">
      {primary}
      {canWithdraw ? (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              className="mt-1 w-full border-destructive/30 text-destructive hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
              disabled={busy}
            >
              Withdraw evaluation
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Withdraw this evaluation?</AlertDialogTitle>
              <AlertDialogDescription>This closes the evaluation. It can be re-proposed later.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => withdraw.mutate({ workflowId: id })}>Withdraw</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </div>
  );
}

function EvaluationPanel({ matterId }: { readonly matterId: string }) {
  const { evaluations, propose, canManage } = useEvaluations(matterId);
  const rows = evaluations.data ?? [];

  // Buttons only — the evaluation's state/summary are lifted onto the Change timeline.
  // While ANY evaluation is in flight you progress or WITHDRAW it; "Propose" (start a
  // NEW one) appears ONLY when none is active. You can't do both at once — to start
  // over you withdraw first, then propose.
  const active = rows.find((e) => !TERMINAL.has(e.state));
  const stage = active !== undefined ? <StageActions ev={active} /> : null;
  const proposeBtn = canManage && active === undefined ? <ProposeDialog submitting={propose.isPending} onSubmit={(v, done) => propose.mutate(v, { onSuccess: done })} /> : null;

  if (stage === null && proposeBtn === null) return null;
  return (
    <div className="grid gap-2.5">
      {stage}
      {proposeBtn}
    </div>
  );
}

export function EvaluationTimelineAction() {
  const { matterId } = useParams<{ matterId: string }>();
  if (matterId === undefined) return null;
  return <EvaluationPanel matterId={matterId} />;
}
