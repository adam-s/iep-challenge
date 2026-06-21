"use client";

import { CalendarDays, Clock, MapPin, Plus, Users, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { SectionLabel } from "@/components/ui/section";

// The "New event" composer is a client island. The calendar page itself is an
// async Server Component (it reads `?view=`); authoring the Radix Dialog trigger
// here — inside a "use client" boundary — keeps the trigger element from being
// serialized across the RSC boundary and re-cloned by Slot, which otherwise
// produced a server/client hydration mismatch (the trigger went missing in SSR).
export function NewEventButton({ className }: { className?: string }) {
  return (
    <FormDialog
      title="New event"
      description="Add it to your calendar without leaving this view."
      saveLabel="Save"
      trigger={
        <Button className={className}>
          <Plus />
          New event
        </Button>
      }
    >
      <div className="space-y-4">
        <Field icon={<CalendarDays className="size-3.5" strokeWidth={1.75} />} label="Title">
          <Input placeholder="Add a title" />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field icon={<Clock className="size-3.5" strokeWidth={1.75} />} label="Start">
            <Input type="datetime-local" defaultValue="2026-05-28T16:00" />
          </Field>
          <Field label="End">
            <Input type="datetime-local" defaultValue="2026-05-28T16:30" />
          </Field>
        </div>
        <Field icon={<MapPin className="size-3.5" strokeWidth={1.75} />} label="Location">
          <Input placeholder="Search for a room or place" />
        </Field>
        <Field icon={<Users className="size-3.5" strokeWidth={1.75} />} label="Invite attendees">
          <Input placeholder="Add required attendees" />
        </Field>
        <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
          <span className="flex items-center gap-2 text-body text-foreground">
            <Video className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
            Teams meeting
          </span>
          <Switch />
        </div>
        <Field label="Notes">
          <Textarea rows={4} placeholder="Add an agenda or notes" className="resize-none" />
        </Field>
      </div>
    </FormDialog>
  );
}

function Field({
  icon,
  label,
  children,
}: {
  icon?: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <SectionLabel as={Label} className="mb-1 flex items-center gap-1.5">
        {icon ? <span>{icon}</span> : null}
        {label}
      </SectionLabel>
      {children}
    </div>
  );
}
