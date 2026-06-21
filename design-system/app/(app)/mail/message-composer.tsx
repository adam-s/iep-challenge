"use client";

import * as React from "react";
import {
  Eye,
  EyeOff,
  FileText,
  Paperclip,
  Send,
  ShieldCheck,
  TriangleAlert,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PersonName } from "@/components/ui/person-name";
import { Callout } from "@/components/ui/callout";
import { DialogClose } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-dialog";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  mailAttachables,
  mailContacts,
  type MailAttachable,
  type MailContact,
  type MailMessage,
} from "@/lib/sample/mail";

// The composer's four entry modes. Each seeds recipients / subject / body
// differently, matching the Outlook reply semantics:
//   compose   → blank
//   reply     → recipient = the sender; subject "Re: …"
//   reply-all → every participant (sender + others on the to-line); "Re: …"
//   forward   → no recipients; subject "Fwd: …"; the original body quoted
export type ComposerMode = "compose" | "reply" | "reply-all" | "forward";

const MODE_LABEL: Record<ComposerMode, string> = {
  compose: "New message",
  reply: "Reply",
  "reply-all": "Reply all",
  forward: "Forward",
};

const SELF_EMAIL = "aisha.r@district.k12";

// Resolve a to-line address to a known contact (so we can render avatar + role
// and reason about family visibility). Unknown addresses become a bare contact.
function contactForEmail(email: string): MailContact {
  const known = mailContacts.find((c) => c.email === email);
  if (known) return known;
  const handle = email.split("@")[0].replace(/[._]/g, " ");
  const initials = handle
    .split(" ")
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 2);
  return { id: email, initials: initials || "?", name: email, email, role: "External" };
}

// Seed the recipient set for a given mode + source message.
function seedRecipients(mode: ComposerMode, message?: MailMessage): MailContact[] {
  if (!message || mode === "compose" || mode === "forward") return [];
  if (mode === "reply") return [message.from];
  // reply-all: the sender plus everyone on the original to-line, minus me,
  // de-duplicated by email.
  const all = [message.from, ...message.to.map(contactForEmail)];
  const seen = new Set<string>();
  return all.filter((c) => {
    if (c.email === SELF_EMAIL || seen.has(c.email)) return false;
    seen.add(c.email);
    return true;
  });
}

function seedSubject(mode: ComposerMode, message?: MailMessage): string {
  if (!message || mode === "compose") return "";
  const base = message.subject.replace(/^(Re:|Fwd:)\s*/i, "");
  return mode === "forward" ? `Fwd: ${base}` : `Re: ${base}`;
}

function seedBody(mode: ComposerMode, message?: MailMessage): string {
  if (mode === "forward" && message) {
    return `\n\n———\nFrom: ${message.from.name}\n${message.body}`;
  }
  return "";
}

export function MessageComposer({
  mode,
  message,
  trigger,
}: {
  mode: ComposerMode;
  message?: MailMessage;
  trigger: React.ReactNode;
}) {
  // Recipients are contact objects so visibility can read `family`. Seeded from
  // the mode; mutable via the picker.
  const [recipients, setRecipients] = React.useState<MailContact[]>(() =>
    seedRecipients(mode, message),
  );
  const [subject, setSubject] = React.useState(() => seedSubject(mode, message));
  const [body, setBody] = React.useState(() => seedBody(mode, message));
  const [attachment, setAttachment] = React.useState<MailAttachable | null>(null);
  const [pickerOpen, setPickerOpen] = React.useState(false);

  function addRecipient(c: MailContact) {
    setRecipients((prev) => (prev.some((r) => r.email === c.email) ? prev : [...prev, c]));
    setPickerOpen(false);
  }
  function removeRecipient(email: string) {
    setRecipients((prev) => prev.filter((r) => r.email !== email));
  }

  // The directory minus already-picked recipients and self — the add menu.
  const addable = mailContacts.filter(
    (c) => c.email !== SELF_EMAIL && !recipients.some((r) => r.email === c.email),
  );

  // Per-recipient document visibility. A staff-only attachment is hidden from
  // family recipients; the composer names exactly who can and can't see it.
  const visibility = React.useMemo(() => {
    if (!attachment) return null;
    if (!attachment.staffOnly) {
      return { visible: recipients, hidden: [] as MailContact[] };
    }
    return {
      visible: recipients.filter((r) => !r.family),
      hidden: recipients.filter((r) => r.family),
    };
  }, [attachment, recipients]);

  // Send gate — the binding verb (Send) needs recipients + a non-empty body.
  // The reason is surfaced so the guard never dead-ends.
  const trimmedBody = body.trim();
  const ready = recipients.length > 0 && trimmedBody.length > 0;
  const blockedReason =
    recipients.length === 0
      ? "Add at least one recipient."
      : trimmedBody.length === 0
        ? "Write a message before sending."
        : undefined;

  return (
    <FormDialog
      title={MODE_LABEL[mode]}
      description={
        mode === "compose"
          ? "Write to a family contact, a teacher, or a colleague."
          : message?.subject
      }
      trigger={trigger}
      footer={
        // CommitBar pattern: the body is rendered above; the verb is gated with
        // a visible reason when it isn't ready.
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-6 py-4">
          <p
            className={cn(
              "flex items-center gap-2 text-label",
              ready ? "text-muted-foreground" : "text-status-warning-fg",
            )}
          >
            {ready ? (
              <ShieldCheck className="size-3.5 shrink-0" strokeWidth={1.75} />
            ) : (
              <TriangleAlert className="size-3.5 shrink-0" strokeWidth={1.75} />
            )}
            {ready ? "Ready to send." : blockedReason}
          </p>
          <div className="flex shrink-0 gap-2">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            {/* A demo composer — send is gated but does not persist. */}
            <Button type="button" disabled={!ready}>
              <Send />
              Send
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Recipients — chips with a remove affordance + an add menu. */}
        <Field label="To" icon={Send}>
          <div className="rounded-lg border border-input px-2 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {recipients.map((r) => (
                <span
                  key={r.email}
                  className="inline-flex items-center gap-1.5 rounded-md bg-surface-sunk py-1 pl-1 pr-1.5 text-label text-foreground"
                >
                  <InitialsAvatar initials={r.initials} size="xs" muted={!r.family} />
                  <PersonName>{r.name}</PersonName>
                  <button
                    type="button"
                    onClick={() => removeRecipient(r.email)}
                    aria-label={`Remove ${r.name}`}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3" strokeWidth={2} />
                  </button>
                </span>
              ))}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setPickerOpen((o) => !o)}
                  aria-expanded={pickerOpen}
                  className="rounded-md px-1.5 py-1 text-label text-primary hover:bg-surface-accent"
                >
                  {recipients.length ? "Add recipient" : "Add a recipient…"}
                </button>
                {pickerOpen ? (
                  <RecipientMenu addable={addable} onPick={addRecipient} />
                ) : null}
              </div>
            </div>
          </div>
        </Field>

        <Field label="Subject">
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
          />
        </Field>

        <Field label="Message">
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={mode === "forward" ? 8 : 6}
            placeholder="Write your message…"
          />
        </Field>

        {/* Attachment + per-recipient visibility. */}
        <div>
          <AttachmentControl
            attachment={attachment}
            onAttach={setAttachment}
            onClear={() => setAttachment(null)}
          />
          {attachment && visibility ? (
            <VisibilityNote attachment={attachment} visibility={visibility} />
          ) : null}
        </div>
      </div>
    </FormDialog>
  );
}

// The add-recipient dropdown — a plain positioned panel (no Radix; the parent
// already owns the open-state). Each row shows who they are and flags family
// contacts so the sender knows visibility implications before attaching.
function RecipientMenu({
  addable,
  onPick,
}: {
  addable: MailContact[];
  onPick: (c: MailContact) => void;
}) {
  return (
    <div className="absolute left-0 top-full z-20 mt-1 max-h-64 w-72 overflow-y-auto rounded-lg border border-border bg-card py-1 shadow-md">
      {addable.length === 0 ? (
        <div className="px-3 py-2 text-label text-muted-foreground">Everyone is added.</div>
      ) : (
        addable.map((c) => (
          <button
            key={c.email}
            type="button"
            onClick={() => onPick(c)}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-muted"
          >
            <InitialsAvatar initials={c.initials} size="sm" muted={!c.family} />
            <span className="min-w-0 flex-1 leading-tight">
              <PersonName truncate className="block text-body">{c.name}</PersonName>
              <span className="block truncate text-label text-muted-foreground">{c.role}</span>
            </span>
          </button>
        ))
      )}
    </div>
  );
}

// Attach-a-document control. Closed list of attachable records; one at a time
// keeps the visibility story legible.
function AttachmentControl({
  attachment,
  onAttach,
  onClear,
}: {
  attachment: MailAttachable | null;
  onAttach: (a: MailAttachable) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  if (attachment) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
        <span className="flex min-w-0 items-center gap-2">
          <FileText className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
          <span className="truncate text-body text-foreground">{attachment.name}</span>
          <span className="shrink-0 font-mono text-micro text-muted-foreground">{attachment.size}</span>
        </span>
        <button
          type="button"
          onClick={onClear}
          aria-label="Remove attachment"
          className="shrink-0 text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" strokeWidth={2} />
        </button>
      </div>
    );
  }
  return (
    <div className="relative">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <Paperclip className="size-3.5" strokeWidth={1.75} />
        Attach a document
      </Button>
      {open ? (
        <div className="absolute left-0 top-full z-20 mt-1 max-h-64 w-80 overflow-y-auto rounded-lg border border-border bg-card py-1 shadow-md">
          {mailAttachables.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                onAttach(a);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left hover:bg-muted"
            >
              <span className="flex min-w-0 items-center gap-2">
                <FileText className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                <span className="truncate text-body text-foreground">{a.name}</span>
              </span>
              <span className="shrink-0 text-micro text-muted-foreground">
                {a.staffOnly ? "Staff only" : a.kind}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// The per-recipient visibility readout. Names who can see the attachment and who
// can't — derived from the document's staff-only flag against each recipient's
// family role (the rights model: a family can't see staff-only documents).
function VisibilityNote({
  attachment,
  visibility,
}: {
  attachment: MailAttachable;
  visibility: { visible: MailContact[]; hidden: MailContact[] };
}) {
  const names = (list: MailContact[]) => list.map((c) => c.name).join(" · ");
  if (attachment.staffOnly && visibility.hidden.length > 0) {
    return (
      <Callout
        tone="warning"
        icon={EyeOff}
        title="This document is staff-only"
        className="mt-2"
      >
        {visibility.visible.length > 0 ? (
          <>Visible to {names(visibility.visible)} · </>
        ) : null}
        hidden from {names(visibility.hidden)}. Family contacts won&rsquo;t receive the
        attachment.
      </Callout>
    );
  }
  if (visibility.visible.length > 0) {
    return (
      <Callout tone="ok" icon={Eye} className="mt-2">
        Visible to {names(visibility.visible)}.
      </Callout>
    );
  }
  return (
    <Callout tone="neutral" icon={Eye} className="mt-2">
      Add recipients to see who can open this document.
    </Callout>
  );
}
