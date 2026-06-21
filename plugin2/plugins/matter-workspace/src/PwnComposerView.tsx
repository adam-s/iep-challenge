// PwnComposerView — presentation for the PWN composer. Dumb: renders a (ready)
// PwnComposerVM, no API access (component-logic-separation.md). The §300.503(b)
// field defs (labels + help + row sizing) are presentation and live here; the
// breadcrumb arrives pre-rendered from the thin page.
import type { ReactNode } from "react";
import { Button, PageHeader, PageShell, Text, WorkspaceCard } from "@plugin/ui";
import { savePwnBodyAction } from "./pwnComposerActions.js";
import type { PwnComposerVM } from "./pwnComposerViewModel.js";

const FIELD_DEFS: ReadonlyArray<{
  readonly name: string;
  readonly label: string;
  readonly help: string;
  readonly minRows: number;
}> = [
  {
    name: "proposedAction",
    label: "Proposed action",
    help: "What the school is proposing to do — or refusing to do.",
    minRows: 3,
  },
  {
    name: "reasonForAction",
    label: "Basis for the action",
    help: "Why this action is being proposed. Cite the data and reasoning.",
    minRows: 4,
  },
  {
    name: "evaluationSources",
    label: "Evaluation sources",
    help: "Each evaluation procedure, assessment, record, or report the school used in making this decision.",
    minRows: 4,
  },
  {
    name: "alternativesConsidered",
    label: "Alternatives considered",
    help: "Other options the team considered and why they were rejected.",
    minRows: 4,
  },
  {
    name: "otherFactors",
    label: "Other relevant factors",
    help: "Any other factors that are relevant to the proposed action.",
    minRows: 3,
  },
  {
    name: "proceduralSafeguards",
    label: "Procedural-safeguards statement",
    help: "The statement that parent rights apply, plus how to obtain the full safeguards notice.",
    minRows: 3,
  },
  {
    name: "parentResources",
    label: "Parent-help resources",
    help: "Sources of help understanding this notice (Parent Information Center, etc.).",
    minRows: 2,
  },
];

type ReadyVM = Extract<PwnComposerVM, { kind: "ready" }>;

export function PwnComposerView({
  vm,
  breadcrumb,
}: {
  readonly vm: ReadyVM;
  readonly breadcrumb: ReactNode;
}): ReactNode {
  return (
    <PageShell>
      <main
        data-component="pwn-composer-page"
        style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}
      >
        <PageHeader
          eyebrow="Prior Written Notice"
          title={vm.docTitle}
          subtitle="Edit §300.503 fields"
          breadcrumb={breadcrumb}
        />
        <WorkspaceCard label="Body — §300.503(b) required content">
          <form action={savePwnBodyAction}>
            <input type="hidden" name="matterId" value={vm.matterId} />
            <input type="hidden" name="documentId" value={vm.docId} />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 16,
                marginBottom: 18,
              }}
            >
              {FIELD_DEFS.map((field) => (
                <label
                  key={field.name}
                  style={{ display: "flex", flexDirection: "column", gap: 4 }}
                >
                  <Text role="meta" as="span">
                    {field.label}
                  </Text>
                  <Text role="meta" as="span" color="var(--ui-subtle)">
                    {field.help}
                  </Text>
                  <textarea
                    name={field.name}
                    data-component="pwn-composer-field"
                    defaultValue={vm.body[field.name] ?? ""}
                    rows={field.minRows}
                    style={{
                      fontFamily: "var(--ui-font-sans)",
                      fontSize: 14,
                      padding: "10px 12px",
                      border: "1px solid var(--ui-hairline)",
                      borderRadius: 6,
                      resize: "vertical",
                      background: "var(--ui-surface)",
                    }}
                  />
                </label>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <a
                href={`/matters/${vm.matterId}/documents/${vm.docId}`}
                data-component="pwn-composer-cancel"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "8px 14px",
                  borderRadius: 6,
                  border: "1px solid var(--ui-hairline)",
                  background: "var(--ui-surface)",
                  color: "var(--ui-ink)",
                  fontSize: 14,
                  textDecoration: "none",
                }}
              >
                Cancel
              </a>
              <Button type="submit" variant="primary" data-act="pwn.updateBody">
                Save body
              </Button>
            </div>
          </form>
        </WorkspaceCard>
      </main>
    </PageShell>
  );
}
