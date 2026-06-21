"use client";

import * as React from "react";
import {
  CalendarClock,
  Clock,
  FileText,
  Globe,
  Hash,
  type LucideIcon,
  Mail,
  MapPin,
  NotebookPen,
  Phone,
  Target,
  Type,
  User,
  Users,
  Video,
} from "lucide-react";

import { Page, PageBody, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  contactRoleOptions,
  dataSourceOptions,
  eventTypeOptions,
  formTypes,
  goalOptions,
  languageOptions,
  serviceTypeOptions,
  staffOptions,
  studentOptions,
} from "@/lib/sample/forms";

export default function FormsPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Workspace"
        title="Forms"
        description="Open any form in place — no page change. Good when you're holding a lot of related context."
      />
      <PageBody>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {formTypes.map((form) => (
            <Card key={form.kind} className="justify-between">
              <CardHeader>
                <span className="flex size-9 items-center justify-center rounded-lg bg-surface-accent text-primary">
                  <form.icon className="size-4" strokeWidth={1.75} />
                </span>
                <CardTitle className="mt-3">{form.title}</CardTitle>
                <CardDescription className="leading-relaxed">
                  {form.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FormTrigger kind={form.kind} label={form.triggerLabel} />
              </CardContent>
            </Card>
          ))}
        </div>
      </PageBody>
    </Page>
  );
}

// Maps a form kind to the modal that opens for it. Each modal renders the full
// field set; the trigger is a plain Button styled as the card's primary action.
function FormTrigger({
  kind,
  label,
}: {
  kind: (typeof formTypes)[number]["kind"];
  label: string;
}) {
  const trigger = (
    <Button variant="outline" className="w-full justify-center">
      {label}
    </Button>
  );

  switch (kind) {
    case "event":
      return <EventForm trigger={trigger} />;
    case "contact":
      return <ContactForm trigger={trigger} />;
    case "service":
      return <ServiceForm trigger={trigger} />;
    case "progress-note":
      return <ProgressNoteForm trigger={trigger} />;
  }
}

/* ── Field primitives (Outlook-style: a small leading icon per row) ─────────── */

// A labelled field row. The label carries a small leading lucide icon; the
// control sits beneath it. `span` lets a field claim a full grid row.
function Field({
  id,
  label,
  icon: Icon,
  children,
  hint,
  className,
}: {
  id: string;
  label: string;
  icon: LucideIcon;
  children: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-label text-muted-foreground">
        <Icon className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
        {label}
      </Label>
      {children}
      {hint ? <p className="text-micro text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

// The two-column grid the dense forms lay their fields out on.
function FieldGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>;
}

// A select wired to the shared trigger styling, full-width inside its field.
function FieldSelect({
  id,
  placeholder,
  options,
  defaultValue,
}: {
  id: string;
  placeholder: string;
  options: string[];
  defaultValue?: string;
}) {
  return (
    <Select defaultValue={defaultValue}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem key={opt} value={opt}>
            {opt}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// The inline Teams/Meet toggle row used by the event form — label + helper on
// the left, switch on the right, boxed to read as one relational control.
function ToggleRow({
  id,
  icon: Icon,
  label,
  hint,
  defaultChecked,
}: {
  id: string;
  icon: LucideIcon;
  label: string;
  hint: string;
  defaultChecked?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-sunk px-3 py-2">
      <div className="min-w-0 space-y-0.5">
        <Label htmlFor={id} className="text-body font-medium text-foreground">
          <Icon className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
          {label}
        </Label>
        <p className="text-micro text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} defaultChecked={defaultChecked} />
    </div>
  );
}

/* ── Example forms ──────────────────────────────────────────────────────────── */

// New event — the dense relational example: type + title, start/end
// datetime-local, location, attendees, an online-meeting Switch, and notes.
function EventForm({ trigger }: { trigger: React.ReactNode }) {
  return (
    <FormDialog
      trigger={trigger}
      title="New event"
      description="Schedule a meeting and invite the team — saved to the shared calendar."
      saveLabel="Create event"
    >
      <div className="space-y-4">
        <FieldGrid>
          <Field id="event-type" label="Event type" icon={CalendarClock}>
            <FieldSelect
              id="event-type"
              placeholder="Choose a type"
              options={eventTypeOptions}
              defaultValue={eventTypeOptions[0]}
            />
          </Field>
          <Field id="event-student" label="Student" icon={User}>
            <FieldSelect
              id="event-student"
              placeholder="Link a student"
              options={studentOptions}
            />
          </Field>
        </FieldGrid>

        <Field id="event-title" label="Title" icon={Type}>
          <Input
            id="event-title"
            defaultValue="Annual review — Alex Rivera"
            placeholder="What is this event?"
          />
        </Field>

        <FieldGrid>
          <Field id="event-start" label="Starts" icon={CalendarClock}>
            <Input
              id="event-start"
              type="datetime-local"
              defaultValue="2026-06-04T14:00"
            />
          </Field>
          <Field id="event-end" label="Ends" icon={CalendarClock}>
            <Input
              id="event-end"
              type="datetime-local"
              defaultValue="2026-06-04T15:00"
            />
          </Field>
        </FieldGrid>

        <Field
          id="event-location"
          label="Location"
          icon={MapPin}
          hint="Room, address, or leave blank for an online-only meeting."
        >
          <Input
            id="event-location"
            defaultValue="Room 14 · Lincoln Elementary"
            placeholder="Where is it?"
          />
        </Field>

        <Field
          id="event-attendees"
          label="Attendees"
          icon={Users}
          hint="Required IEP team plus anyone the family invites."
        >
          <Input
            id="event-attendees"
            defaultValue="Casey Liu, Sam Davies, Dr. Priya Chen, Pat Rivera"
            placeholder="Add people by name or email"
          />
        </Field>

        <ToggleRow
          id="event-teams"
          icon={Video}
          label="Teams meeting"
          hint="Generate a join link and email it with the invite."
          defaultChecked
        />

        <Field id="event-notes" label="Notes / agenda" icon={FileText}>
          <Textarea
            id="event-notes"
            rows={4}
            className="resize-none"
            defaultValue="Review progress on reading-fluency goal, discuss minutes for next year, confirm assessment timeline."
            placeholder="Agenda items, prep notes, links…"
          />
        </Field>
      </div>
    </FormDialog>
  );
}

// New contact — adds a person to a student's circle with role + language.
function ContactForm({ trigger }: { trigger: React.ReactNode }) {
  return (
    <FormDialog
      trigger={trigger}
      title="New contact"
      description="Add a person to a student's circle of support."
      saveLabel="Add contact"
    >
      <div className="space-y-4">
        <FieldGrid>
          <Field id="contact-first" label="First name" icon={User}>
            <Input id="contact-first" placeholder="First name" />
          </Field>
          <Field id="contact-last" label="Last name" icon={User}>
            <Input id="contact-last" placeholder="Last name" />
          </Field>
        </FieldGrid>

        <FieldGrid>
          <Field id="contact-role" label="Role" icon={Users}>
            <FieldSelect
              id="contact-role"
              placeholder="Choose a role"
              options={contactRoleOptions}
              defaultValue={contactRoleOptions[0]}
            />
          </Field>
          <Field id="contact-student" label="For student" icon={User}>
            <FieldSelect
              id="contact-student"
              placeholder="Link a student"
              options={studentOptions}
            />
          </Field>
        </FieldGrid>

        <FieldGrid>
          <Field id="contact-email" label="Email" icon={Mail}>
            <Input
              id="contact-email"
              type="email"
              placeholder="name@example.com"
            />
          </Field>
          <Field id="contact-phone" label="Phone" icon={Phone}>
            <Input id="contact-phone" type="tel" placeholder="(555) 010-0000" />
          </Field>
        </FieldGrid>

        <Field
          id="contact-language"
          label="Preferred language"
          icon={Globe}
          hint="Notices and meeting invites go out in this language."
        >
          <FieldSelect
            id="contact-language"
            placeholder="Choose a language"
            options={languageOptions}
            defaultValue={languageOptions[0]}
          />
        </Field>

        <Field id="contact-notes" label="Notes" icon={FileText}>
          <Textarea
            id="contact-notes"
            rows={3}
            className="resize-none"
            placeholder="Best times to reach, relationship to student, accommodations…"
          />
        </Field>
      </div>
    </FormDialog>
  );
}

// Log service minutes — the second dense example: records a delivered service
// against a student's commitment, goal in view.
function ServiceForm({ trigger }: { trigger: React.ReactNode }) {
  return (
    <FormDialog
      trigger={trigger}
      title="Log service minutes"
      description="Record a delivered service against the student's minutes commitment."
      saveLabel="Log service"
    >
      <div className="space-y-4">
        <FieldGrid>
          <Field id="service-student" label="Student" icon={User}>
            <FieldSelect
              id="service-student"
              placeholder="Choose a student"
              options={studentOptions}
              defaultValue={studentOptions[0]}
            />
          </Field>
          <Field id="service-type" label="Service" icon={Clock}>
            <FieldSelect
              id="service-type"
              placeholder="Choose a service"
              options={serviceTypeOptions}
              defaultValue={serviceTypeOptions[0]}
            />
          </Field>
        </FieldGrid>

        <FieldGrid>
          <Field id="service-date" label="Date delivered" icon={CalendarClock}>
            <Input
              id="service-date"
              type="date"
              defaultValue="2026-05-28"
            />
          </Field>
          <Field
            id="service-minutes"
            label="Minutes"
            icon={Hash}
            hint="Commitment: 120 min/week · 90 logged so far."
          >
            <Input
              id="service-minutes"
              type="number"
              inputMode="numeric"
              defaultValue="30"
              placeholder="0"
            />
          </Field>
        </FieldGrid>

        <FieldGrid>
          <Field id="service-provider" label="Provider" icon={User}>
            <FieldSelect
              id="service-provider"
              placeholder="Who delivered it"
              options={staffOptions}
              defaultValue={staffOptions[1]}
            />
          </Field>
          <Field id="service-goal" label="Toward goal" icon={Target}>
            <FieldSelect
              id="service-goal"
              placeholder="Link a goal"
              options={goalOptions}
              defaultValue={goalOptions[0]}
            />
          </Field>
        </FieldGrid>

        <ToggleRow
          id="service-group"
          icon={Users}
          label="Group session"
          hint="Delivered to more than one student at once."
        />

        <Field id="service-notes" label="Session notes" icon={FileText}>
          <Textarea
            id="service-notes"
            rows={4}
            className="resize-none"
            placeholder="What was worked on, how the student responded, any follow-up…"
          />
        </Field>
      </div>
    </FormDialog>
  );
}

// Progress note — a quick observation tied to a goal and data source.
function ProgressNoteForm({ trigger }: { trigger: React.ReactNode }) {
  return (
    <FormDialog
      trigger={trigger}
      title="Progress note"
      description="Capture an observation tied to a goal — rolls into the next progress report."
      saveLabel="Save note"
    >
      <div className="space-y-4">
        <FieldGrid>
          <Field id="note-student" label="Student" icon={User}>
            <FieldSelect
              id="note-student"
              placeholder="Choose a student"
              options={studentOptions}
              defaultValue={studentOptions[0]}
            />
          </Field>
          <Field id="note-goal" label="Goal" icon={Target}>
            <FieldSelect
              id="note-goal"
              placeholder="Link a goal"
              options={goalOptions}
              defaultValue={goalOptions[0]}
            />
          </Field>
        </FieldGrid>

        <FieldGrid>
          <Field id="note-date" label="Observed on" icon={CalendarClock}>
            <Input id="note-date" type="date" defaultValue="2026-05-28" />
          </Field>
          <Field id="note-source" label="Data source" icon={NotebookPen}>
            <FieldSelect
              id="note-source"
              placeholder="Choose a source"
              options={dataSourceOptions}
              defaultValue={dataSourceOptions[0]}
            />
          </Field>
        </FieldGrid>

        <Field
          id="note-measure"
          label="Measure"
          icon={Hash}
          hint="The number behind the observation, if there is one (e.g. 58 wpm)."
        >
          <Input id="note-measure" placeholder="58 wpm" />
        </Field>

        <Field id="note-observation" label="Observation" icon={FileText}>
          <Textarea
            id="note-observation"
            rows={5}
            className="resize-none"
            placeholder="What you saw, in plain language a family can read…"
          />
        </Field>
      </div>
    </FormDialog>
  );
}
