"use client";

import * as React from "react";
import {
  Building2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Tag,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/ui/form-dialog";
import { cn } from "@/lib/utils";

// "New person" composer. A client island for the same reason the calendar's
// New-event button is one: the People page is an async Server Component, and
// authoring the Radix Dialog trigger inside a "use client" boundary keeps the
// trigger element from being serialized across the RSC boundary and re-cloned
// by Slot (which produced a hydration mismatch on the calendar).
//
// Field style follows the Outlook "New contact" reference: icon-prefixed,
// borderless rows that share one hairline baseline, with progressive "+ Add …"
// disclosure instead of a wall of always-visible inputs. Calmer and denser than
// bordered inputs for a relational record with many optional fields.
export function NewPersonButton({ className }: { className?: string }) {
  return (
    <FormDialog
      title="New person"
      description="Add someone on the team — a family contact, a provider, a colleague."
      saveLabel="Add person"
      trigger={
        <Button className={className}>
          <Plus />
          New person
        </Button>
      }
    >
      <div className="flex flex-col">
        <Row icon={UserRound} placeholder="First name" />
        <Row placeholder="Last name" />
        <AddMore label="Add name field" />

        <Row icon={Mail} placeholder="Email address" type="email" className="mt-4" />
        <AddMore label="Add email" />

        <Row icon={Phone} placeholder="Mobile phone number" type="tel" className="mt-4" />
        <AddMore label="Add phone" />

        <Row icon={MapPin} placeholder="Address" className="mt-4" />
        <AddMore label="Add address" />

        <Row icon={Building2} placeholder="Company or school" className="mt-4" />
        <AddMore label="Add work field" />

        <Row icon={Tag} placeholder="Role — student, family, provider…" className="mt-4" />
        <AddMore label="Categorize" />
      </div>
    </FormDialog>
  );
}

// One borderless field row: icon gutter + underline input. The icon column is a
// fixed width so every row's text baseline lines up whether or not it has an icon.
function Row({
  icon: Icon,
  placeholder,
  type = "text",
  className,
}: {
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  placeholder: string;
  type?: string;
  className?: string;
}) {
  return (
    <label className={cn("flex items-center gap-3 border-b border-border py-2", className)}>
      <span className="flex w-4 shrink-0 justify-center text-muted-foreground">
        {Icon ? <Icon className="size-4" strokeWidth={1.75} /> : null}
      </span>
      <input
        type={type}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-body text-foreground outline-none placeholder:text-muted-foreground"
      />
    </label>
  );
}

// The "+ Add …" disclosure affordance — accent text, sits in the icon gutter.
function AddMore({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="flex items-center gap-3 py-2 text-body text-primary hover:underline"
    >
      <span className="flex w-4 shrink-0 justify-center">
        <Plus className="size-3.5" strokeWidth={2} />
      </span>
      {label}
    </button>
  );
}
