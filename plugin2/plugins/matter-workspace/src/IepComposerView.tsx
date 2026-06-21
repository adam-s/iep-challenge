// IepComposerView — presentation for the IEP composer. Dumb: renders a (ready)
// IepComposerVM, no API access (component-logic-separation.md). The §300.320
// field shape comes from the VM's parsed profile; this file only renders the
// form + textarea copy. The breadcrumb arrives pre-rendered from the thin page.
import type { ReactNode } from "react";
import { Button, PageHeader, PageShell, Text, WorkspaceCard } from "@plugin/ui";
import { saveIepSectionsAction } from "./iepComposerActions.js";
import { IepRowList } from "./components/IepRowList.js";
import type { IepComposerVM } from "./iepComposerViewModel.js";

type ReadyVM = Extract<IepComposerVM, { kind: "ready" }>;

export function IepComposerView({
  vm,
  breadcrumb,
}: {
  readonly vm: ReadyVM;
  readonly breadcrumb: ReactNode;
}): ReactNode {
  const { profile } = vm;
  return (
    <PageShell>
      <main
        data-component="iep-composer-page"
        style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}
      >
        <PageHeader
          eyebrow="Individualized Education Program"
          title={vm.docTitle}
          subtitle="Edit §300.320 sections"
          breadcrumb={breadcrumb}
        />
        <div style={{ padding: "24px 24px 32px" }}>
          <form
            action={saveIepSectionsAction}
            style={{ display: "flex", flexDirection: "column", gap: 16 }}
          >
            <input type="hidden" name="matterId" value={vm.matterId} />
            <input type="hidden" name="documentId" value={vm.docId} />

            <WorkspaceCard label="Parent & student concerns">
              <ProseField
                name="concerns"
                label="What the family and student want addressed this year."
                defaultValue={profile.concerns ?? ""}
              />
            </WorkspaceCard>

            <WorkspaceCard label="Team vision">
              <ProseField
                name="vision"
                label="Where the team wants the student to be a year from now."
                defaultValue={profile.vision ?? ""}
              />
            </WorkspaceCard>

            <WorkspaceCard label="Present levels (PLAAFP)">
              <ProseField
                name="plaafp"
                label="Current academic and functional performance with data."
                defaultValue={profile.plaafp ?? ""}
              />
            </WorkspaceCard>

            <WorkspaceCard label="Annual goals">
              <IepRowList
                prefix="goal"
                sectionSingular="goal"
                requiredKey="text"
                initial={profile.annualGoals}
                fields={[
                  {
                    key: "text",
                    label: "Goal — measurable annual outcome.",
                    kind: "prose",
                  },
                  {
                    key: "baseline",
                    label: "Baseline — current performance with data.",
                    kind: "prose",
                  },
                  {
                    key: "target",
                    label: "Target — what success looks like at year-end.",
                    kind: "prose",
                  },
                  {
                    key: "measurementCadence",
                    label: "Measurement cadence — how often progress is checked.",
                    kind: "prose",
                  },
                  {
                    key: "standardAlignment",
                    label: "Aligned standard (optional).",
                    kind: "prose",
                  },
                ]}
              />
            </WorkspaceCard>

            <WorkspaceCard label="Services">
              <IepRowList
                prefix="service"
                sectionSingular="service"
                requiredKey="type"
                initial={profile.services}
                fields={[
                  {
                    key: "type",
                    label: "Service type (e.g. specialized instruction — reading).",
                    kind: "prose",
                  },
                  {
                    key: "minutesPerWeek",
                    label: "Minutes per week.",
                    kind: "number",
                  },
                  {
                    key: "frequency",
                    label: "Frequency (e.g. 4 × 30 min weekly).",
                    kind: "prose",
                  },
                  {
                    key: "location",
                    label: "Location (e.g. resource room, gen-ed classroom).",
                    kind: "prose",
                  },
                  {
                    key: "providerRole",
                    label: "Provider role (e.g. SPED teacher, SLP).",
                    kind: "prose",
                  },
                  {
                    key: "startDate",
                    label: "Start date (YYYY-MM-DD).",
                    kind: "prose",
                  },
                  {
                    key: "endDate",
                    label: "End date (YYYY-MM-DD).",
                    kind: "prose",
                  },
                ]}
              />
            </WorkspaceCard>

            <WorkspaceCard label="Accommodations">
              <IepRowList
                prefix="accommodation"
                sectionSingular="accommodation"
                requiredKey="text"
                initial={profile.accommodations}
                fields={[
                  {
                    key: "text",
                    label: "Accommodation — what the student gets and when.",
                    kind: "prose",
                  },
                  {
                    key: "scope",
                    label:
                      "Scope (e.g. all settings, statewide tests, classroom only).",
                    kind: "prose",
                  },
                  {
                    key: "rationale",
                    label: "Rationale — why this accommodation is needed.",
                    kind: "prose",
                  },
                ]}
              />
            </WorkspaceCard>

            <WorkspaceCard label="Placement & LRE">
              <ProseField
                name="placementSetting"
                label="Setting where instruction will happen + §300.114 LRE rationale."
                defaultValue={profile.placement?.setting ?? ""}
              />
            </WorkspaceCard>

            <WorkspaceCard label="Progress measurement">
              <ProseField
                name="progressMeasurement"
                label="How and when the team will check progress against goals."
                defaultValue={profile.progressMeasurement ?? ""}
              />
            </WorkspaceCard>

            <WorkspaceCard label="Transition planning (§300.320(b))">
              {/* Marker tells the shim this card was rendered in the form (so
                  an empty transition still POSTs as an empty object — distinct
                  from "card not present"). */}
              <input type="hidden" name="transition-included" value="1" />
              <ProseField
                name="transition-postSecondaryGoals"
                label="Post-secondary goals — one per line."
                defaultValue={(profile.transition?.postSecondaryGoals ?? []).join(
                  "\n",
                )}
              />
              <ProseField
                name="transition-transitionServices"
                label="Transition services — one per line."
                defaultValue={(profile.transition?.transitionServices ?? []).join(
                  "\n",
                )}
              />
              <ProseField
                name="transition-coursesOfStudy"
                label="Courses of study — one per line (optional)."
                defaultValue={(profile.transition?.coursesOfStudy ?? []).join(
                  "\n",
                )}
              />
              <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <Text role="meta" as="span">
                  Age-of-majority notice date — required for the IEP year a
                  student turns 17 (YYYY-MM-DD).
                </Text>
                <input
                  name="transition-ageOfMajorityNoticeDate"
                  type="date"
                  data-component="iep-composer-age-of-majority-date"
                  defaultValue={profile.transition?.ageOfMajorityNoticeDate ?? ""}
                  style={{
                    width: 200,
                    padding: "8px 12px",
                    border: "1px solid var(--ui-hairline)",
                    borderRadius: 6,
                    font: "inherit",
                    lineHeight: 1.5,
                    background: "var(--ui-canvas)",
                    color: "var(--ui-ink)",
                  }}
                />
              </label>
            </WorkspaceCard>

            <div
              style={{
                display: "flex",
                gap: 8,
                justifyContent: "flex-end",
                paddingTop: 8,
              }}
            >
              <a
                href={`/matters/${vm.matterId}/documents/${vm.docId}`}
                data-component="iep-composer-cancel"
                style={{ alignSelf: "center" }}
              >
                <Button type="button" variant="secondary">
                  Cancel
                </Button>
              </a>
              <Button
                type="submit"
                variant="primary"
                data-act="iep.updateSections"
              >
                Save sections
              </Button>
            </div>
          </form>
        </div>
      </main>
    </PageShell>
  );
}

function ProseField({
  name,
  label,
  defaultValue,
}: {
  readonly name: string;
  readonly label: string;
  readonly defaultValue: string;
}): ReactNode {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <Text role="meta" as="span">
        {label}
      </Text>
      <textarea
        name={name}
        data-component="iep-composer-field"
        defaultValue={defaultValue}
        rows={4}
        style={{
          width: "100%",
          padding: "8px 12px",
          border: "1px solid var(--ui-hairline)",
          borderRadius: 6,
          font: "inherit",
          lineHeight: 1.5,
          resize: "vertical",
          background: "var(--ui-canvas)",
          color: "var(--ui-ink)",
        }}
      />
    </label>
  );
}
