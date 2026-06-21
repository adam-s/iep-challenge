"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Native form-control wrappers with canonical visual styling.
 *
 * These are the only primitives a route may use for inputs / textareas /
 * selects. They render real HTML elements so server-action forms (`<form
 * action={…}>`) work without client JS. Visual treatment is owned here:
 * radius, border, padding, focus ring, disabled state, invalid state.
 *
 * For label + help text + error, wrap in `WorkflowField` from WorkflowForm,
 * or `<Label>` (Typography.tsx) for ad-hoc cases. Routes never style these
 * controls themselves.
 */

const baseControlClasses =
  "w-full rounded-md border border-border-hairline bg-bg-surface text-body text-fg-default " +
  "px-3 py-2 transition-colors outline-none " +
  "placeholder:text-fg-subtle " +
  "focus-visible:border-ring-focus focus-visible:ring-2 focus-visible:ring-ring-focus/40 " +
  "disabled:cursor-not-allowed disabled:bg-bg-surface-muted disabled:opacity-60 " +
  "aria-invalid:border-status-overdue-border aria-invalid:ring-2 aria-invalid:ring-status-overdue-border/40";

export const TextField = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function TextField({ className, type = "text", ...props }, ref) {
  return (
    <input
      ref={ref}
      data-field="text"
      type={type}
      className={cn(baseControlClasses, "h-10", className)}
      {...props}
    />
  );
});

export const TextAreaField = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextAreaField({ className, rows = 3, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      data-field="textarea"
      rows={rows}
      className={cn(baseControlClasses, "resize-y", className)}
      {...props}
    />
  );
});

/**
 * SearchField — TextField + leading search icon. Owns the icon overlay so
 * routes don't have to position one absolutely themselves.
 */
export const SearchField = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function SearchField({ className, ...props }, ref) {
  return (
    <div data-field="search" className="relative">
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle"
      >
        <circle cx="7" cy="7" r="4.5" strokeLinecap="round" />
        <path d="M11 11l3 3" strokeLinecap="round" />
      </svg>
      <input
        ref={ref}
        data-field-input="search"
        type="search"
        className={cn(baseControlClasses, "h-10 pl-9", className)}
        {...props}
      />
    </div>
  );
});

export const SelectField = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function SelectField({ className, children, ...props }, ref) {
  return (
    <div data-field="select" className="relative">
      <select
        ref={ref}
        className={cn(baseControlClasses, "h-10 appearance-none pr-10", className)}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 6l4 4 4-4" />
      </svg>
    </div>
  );
});
