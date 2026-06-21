"use client";

/**
 * HelpDrawer — persona-aware in-product onboarding.
 *
 * Iter 29 (VC-polish track). A "?" icon in the topbar opens a side
 * drawer that explains what's on the current page and how it
 * relates to the active persona. The persona-awareness primitive
 * the whole product is built on becomes literally explicit: a
 * parent reading the drawer gets a different explanation than the
 * case manager.
 *
 * Architecture: plugins contribute help blocks via PageHelpBlueprint;
 * the host resolves the registry, picks the block matching the
 * current pathname + persona kind, and passes the content to this
 * client component as plain serializable data.
 */
import { useState, type ReactNode } from "react";
import { HelpCircle } from "lucide-react";
import { Drawer } from "./Drawer.js";
import type {
  PageHelpContent,
  PageHelpSection,
} from "./coreExtensionData.js";

export interface HelpDrawerProps {
  /** Resolved help content for the current page + persona. When
   *  null, the button shows a "no help yet" tooltip on hover. */
  readonly content: PageHelpContent | null;
  /** Active persona's kind, for the badge in the drawer header. */
  readonly personaKind?: string;
  /** Active persona's display name, for the badge. */
  readonly personaName?: string;
}

const KIND_LABEL: Readonly<Record<string, string>> = {
  case_manager: "Case manager",
  special_ed_teacher: "Special ed teacher",
  gen_ed_teacher: "Gen-ed teacher",
  related_service_provider: "Related service provider",
  family: "Family / guardian",
  student: "Student",
  administrator: "Administrator",
  evaluator: "Evaluator",
  auditor: "Auditor",
};

export function HelpDrawer(props: HelpDrawerProps): ReactNode {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        data-help-drawer-trigger
        onClick={() => setOpen(true)}
        aria-label="Page help"
        title={
          props.content === null
            ? "No help content for this page yet"
            : "What's on this page?"
        }
        disabled={props.content === null}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-[var(--ui-canvas-soft)]"
        style={{
          color:
            props.content === null
              ? "var(--ui-subtle)"
              : "var(--ui-muted)",
          cursor: props.content === null ? "not-allowed" : "pointer",
        }}
      >
        <HelpCircle size={18} strokeWidth={1.75} />
      </button>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Page help"
        testId="help"
        header={
          <>
            <div className="flex items-center gap-2">
              <HelpCircle
                size={14}
                strokeWidth={2}
                className="text-accent"
              />
              <span
                className="text-label font-semibold uppercase tracking-eyebrow text-accent"
                
              >
                What's on this page
              </span>
            </div>
            <h2
              className="mt-1 text-lg font-semibold leading-tight text-ink"
              
            >
              {props.content?.title ?? "—"}
            </h2>
            {props.content?.subtitle !== undefined && (
              <p
                className="mt-1 text-sm text-muted"
                
              >
                {props.content.subtitle}
              </p>
            )}
            {props.personaKind !== undefined && (
              <div
                className="mt-3 inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-label"
                style={{
                  background: "var(--ui-accent-soft)",
                  color: "var(--ui-accent)",
                  border: "1px solid var(--ui-accent-soft-border)",
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full bg-accent"
                  
                />
                Tuned for{" "}
                <strong>
                  {props.personaName ??
                    KIND_LABEL[props.personaKind] ??
                    props.personaKind}
                </strong>
              </div>
            )}
          </>
        }
        footer={
          <div
            className="text-label text-subtle"
            
          >
            Press <kbd className="font-mono">Esc</kbd> to close, or
            switch personas to see this page reframed.
          </div>
        }
      >
        {props.content === null ? (
          <p className="text-sm text-subtle" >
            No help content registered for this page yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-5">
            {props.content.sections.map((section, i) => (
              <SectionBlock key={i} section={section} />
            ))}
          </ul>
        )}
      </Drawer>
    </>
  );
}

function SectionBlock({
  section,
}: {
  section: PageHelpSection;
}): ReactNode {
  return (
    <li className="flex flex-col gap-1.5">
      <div
        className="text-label font-semibold uppercase tracking-eyebrow text-muted"
        
      >
        {section.heading}
      </div>
      <p
        className="text-sm leading-relaxed text-ink"
        
      >
        {section.body}
      </p>
      {section.bullets !== undefined && section.bullets.length > 0 && (
        <ul className="mt-1 flex flex-col gap-1 pl-4">
          {section.bullets.map((b, i) => (
            <li
              key={i}
              className="text-sm leading-relaxed"
              style={{
                color: "var(--ui-ink)",
                listStyle: "disc",
              }}
            >
              {b}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
