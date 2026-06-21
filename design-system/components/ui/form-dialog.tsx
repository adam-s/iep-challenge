"use client";

import * as React from "react";
import { XIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

// FormDialog — an Outlook-style "open the form in place" modal. Composes the
// shadcn Dialog into a fixed header / scrollable body / fixed footer so a dense
// relational form (an event with attendees, a service-minutes log, …) opens
// over the current surface instead of navigating to a new page. The body
// scrolls on its own; the title and the commit row stay pinned.
//
// Pass `footer` to replace the default Cancel/Save row entirely (e.g. a form
// that needs a destructive verb or a secondary action). Otherwise the default
// footer renders a Cancel (DialogClose) + a primary Save button.
function FormDialog({
  trigger,
  title,
  description,
  children,
  saveLabel = "Save",
  footer,
  contentClassName,
}: {
  trigger: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
  saveLabel?: string;
  footer?: React.ReactNode;
  contentClassName?: string;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "flex max-h-[85vh] flex-col gap-0 p-0 sm:max-w-2xl",
          contentClassName,
        )}
      >
        {/* Header — pinned. Title doubles as the only place legal/section
            naming lands; the X mirrors the standalone-page close affordance. */}
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div className="min-w-0 space-y-1">
            <DialogTitle className="text-title font-semibold tracking-tight text-foreground">
              {title}
            </DialogTitle>
            {description ? (
              <DialogDescription className="text-body text-muted-foreground">
                {description}
              </DialogDescription>
            ) : null}
          </div>
          <DialogClose asChild>
            <Button variant="ghost" size="icon-sm" className="-mr-1 shrink-0">
              <XIcon strokeWidth={1.75} />
              <span className="sr-only">Close</span>
            </Button>
          </DialogClose>
        </div>

        {/* Body — the only scroll region, so the form can hold rich relational
            fields without pushing the commit row off-screen. */}
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {/* Footer — pinned. Default = Cancel + Save; override via `footer`. */}
        {footer ?? (
          <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit">{saveLabel}</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export { FormDialog };
