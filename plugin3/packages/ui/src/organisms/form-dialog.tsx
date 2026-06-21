/**
 * FormDialog — the "open a form in place" modal shell of the forms harness:
 * a pinned header (title + description) / a scrolling body / a pinned footer,
 * over our Dialog. Open a dense form over the current surface instead of
 * navigating away.
 *
 * Two body modes:
 *   - SUBMIT form — pass `onSubmit`; the body+footer become a <form> and the
 *     default footer is Cancel + a type="submit" Save (label via `saveLabel`,
 *     busy via `submitting`). For create/edit forms built from <Field>s.
 *   - custom body — omit `onSubmit` (and `footer`); the body stands alone, e.g. a
 *     people-search that commits on select and closes itself.
 *
 * Controlled (`open`/`onOpenChange`) or uncontrolled (`trigger`). The close [X]
 * is the Dialog's built-in. Width follows DialogContent (override via `className`).
 */
import { type FormEvent, type ReactNode } from "react";
import { Button } from "../components/ui/button.js";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog.js";
import { cn } from "../lib/cn.js";

export function FormDialog(props: {
  /** Uncontrolled: the element that opens the dialog (rendered asChild). */
  readonly trigger?: ReactNode;
  /** Controlled open state (pair with onOpenChange). */
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly title: ReactNode;
  readonly description?: ReactNode;
  readonly children: ReactNode;
  /** Set for a submit form: wraps body+footer in a <form>; Save is type="submit". */
  readonly onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  readonly saveLabel?: string;
  /** Disable Save + mark the form busy (e.g. a mutation pending). */
  readonly submitting?: boolean;
  /** Replace the default footer. Omit (with no onSubmit) for no footer at all. */
  readonly footer?: ReactNode;
  /** Sizing/positioning override on the dialog surface. */
  readonly className?: string;
  /** Padding override for the scrolling body (default px-5 py-4). */
  readonly bodyClassName?: string;
}) {
  const footer =
    props.footer ??
    (props.onSubmit !== undefined ? (
      <div className="flex justify-end gap-2 border-t px-5 py-3">
        <DialogClose asChild>
          <Button type="button" variant="outline">Cancel</Button>
        </DialogClose>
        <Button type="submit" disabled={props.submitting ?? false}>{props.saveLabel ?? "Save"}</Button>
      </div>
    ) : null);

  const inner = (
    <>
      <DialogHeader className="border-b px-5 py-4 text-left">
        <DialogTitle>{props.title}</DialogTitle>
        {props.description != null ? <DialogDescription>{props.description}</DialogDescription> : null}
      </DialogHeader>
      <div className={cn("flex-1 overflow-y-auto px-5 py-4", props.bodyClassName)}>{props.children}</div>
      {footer}
    </>
  );

  // A Radix Select inside the form can leave `body { pointer-events: none }` stuck
  // when the dialog closes mid-teardown — freezing the ENTIRE page behind it. Clear
  // it on every close (next tick, after Radix's own teardown) so a form can never
  // lock the surface. See radix-ui/primitives#2122. Forwards to the caller's handler.
  const handleOpenChange = (next: boolean): void => {
    props.onOpenChange?.(next);
    if (!next && typeof document !== "undefined") {
      setTimeout(() => {
        document.body.style.pointerEvents = "";
      }, 0);
    }
  };

  // Always forward onOpenChange (the freeze guard runs even for uncontrolled use);
  // only pass `open` when controlled (exactOptionalPropertyTypes: no `undefined`).
  const controlled: { open?: boolean; onOpenChange: (open: boolean) => void } = { onOpenChange: handleOpenChange };
  if (props.open !== undefined) controlled.open = props.open;

  return (
    <Dialog {...controlled}>
      {props.trigger != null ? <DialogTrigger asChild>{props.trigger}</DialogTrigger> : null}
      <DialogContent className={cn("flex max-h-[85vh] flex-col gap-0 p-0", props.className)}>
        {props.onSubmit !== undefined ? (
          <form onSubmit={props.onSubmit} className="contents">
            {inner}
          </form>
        ) : (
          inner
        )}
      </DialogContent>
    </Dialog>
  );
}
