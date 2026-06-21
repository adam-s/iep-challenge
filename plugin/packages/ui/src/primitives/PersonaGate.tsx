/**
 * PersonaGate — admin/persona access-gate primitive (iter 77 step 2).
 *
 * Replaces the identical anon + non-admin null-check branch repeated
 * across the 3 admin pages (StaffPage.tsx:46-87, StudentsPage.tsx:40-82,
 * AssignmentsPage.tsx's local `AdminGateBranch` at lines 442-486). Each
 * page reproduced ~30 lines of "if no persona → ListLayout+EmptyState
 * with sign-in prompt; if wrong kind → ListLayout+EmptyState with
 * 'switch persona' prompt".
 *
 * UI-LAYER gate only. The action layer's persona check
 * (optionalConsumes(identityApiRef) + handler-level kind check; see
 * D-0048/0051) is the defense-in-depth floor and stays in place; this
 * primitive is the user-experience wrapper that surfaces the right
 * empty-state without each page re-implementing it.
 *
 * Render-prop API so the consumer chooses the AUTHED layout (ListWorkspace
 * for the admin roster pages, DetailWorkspace for AssignmentsPage):
 *
 *   <PersonaGate
 *     persona={persona}
 *     requires="administrator"
 *     title="Staff"
 *     surfaceDescription="District admin surface — add staff to the IEP roster."
 *   >
 *     {(persona) => <ListLayout>...</ListLayout>}
 *   </PersonaGate>
 *
 * When the gate blocks, renders a centered Card with the standard
 * eyebrow + title + explanation + "Switch persona" link.
 */
import type { ReactNode } from "react";
import { Link } from "../Link.js";

export interface PersonaSubject {
  readonly id: string;
  readonly kind: string;
  readonly displayName: string;
}

export interface PersonaGateProps {
  /** The active persona, or null/undefined when anonymous. */
  readonly persona: PersonaSubject | null | undefined;
  /** Required persona-kind value (e.g. "administrator"). */
  readonly requires: string;
  /** Page title shown in the gate card eyebrow + heading. */
  readonly title: string;
  /** One-line description shown in the gate card body. */
  readonly surfaceDescription?: string;
  /** Where the "Switch persona" link goes. Defaults to /admin/persona. */
  readonly switchPersonaHref?: string;
  /** Render the authed body (when persona.kind === requires). The
   *  render-prop receives the typed persona so consumers don't have
   *  to re-narrow. */
  readonly children: (persona: PersonaSubject) => ReactNode;
}

export function PersonaGate(props: PersonaGateProps): ReactNode {
  const {
    persona,
    requires,
    title,
    surfaceDescription,
    switchPersonaHref = "/admin/persona",
    children,
  } = props;

  if (persona === undefined || persona === null) {
    return (
      <GateCard
        title={title}
        eyebrow={requires.toUpperCase()}
        body={
          <>
            Sign in to view this surface.{" "}
            <Link href={switchPersonaHref}>Switch persona</Link>.
          </>
        }
      />
    );
  }

  if (persona.kind !== requires) {
    return (
      <GateCard
        title={title}
        eyebrow={requires.toUpperCase()}
        body={
          <>
            You're signed in as <strong>{persona.displayName}</strong> (
            <code>{persona.kind}</code>).{" "}
            {surfaceDescription !== undefined
              ? `${surfaceDescription} `
              : null}
            This surface is {requires}-only. Switch via{" "}
            <Link href={switchPersonaHref}>{switchPersonaHref}</Link>.
          </>
        }
      />
    );
  }

  return <>{children(persona)}</>;
}

function GateCard(props: {
  eyebrow: string;
  title: string;
  body: ReactNode;
}): ReactNode {
  return (
    <div className="flex h-full items-center justify-center p-12">
      <div
        className="max-w-md border p-6 text-center"
        style={{
          borderRadius: "var(--ui-radius-lg)",
          borderColor: "var(--ui-hairline)",
          background: "var(--ui-surface)",
        }}
        data-persona-gate
      >
        <div
          className="font-medium uppercase"
          style={{
            color: "var(--ui-muted)",
            fontSize: "var(--ui-text-micro)",
            letterSpacing: "var(--ui-tracking-eyebrow)",
          }}
        >
          {props.eyebrow}
        </div>
        <h1
          className="mt-1 font-semibold"
          style={{
            color: "var(--ui-ink)",
            fontSize: "var(--ui-text-subtitle)",
            lineHeight: "var(--ui-text-subtitle-leading)",
          }}
        >
          {props.title}
        </h1>
        <p
          className="mt-3 text-sm"
          style={{
            color: "var(--ui-muted)",
            fontSize: "var(--ui-text-meta)",
            lineHeight: "var(--ui-text-meta-leading)",
          }}
        >
          {props.body}
        </p>
      </div>
    </div>
  );
}
