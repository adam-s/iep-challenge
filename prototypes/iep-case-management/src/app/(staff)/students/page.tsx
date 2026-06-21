import { redirect } from "next/navigation";
import {
  Body,
  Caption,
  EntityLookupRow,
  FilterChip,
  FilterChipClear,
  PageHeader,
  PageShell,
  Panel,
  RowList,
  SearchField,
  SelectField,
} from "@/components/primitives";
import { Button } from "@/components/ui/button";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { listStudents, type StudentListRow } from "@/db/queries/lists";
import type { ActingPersona } from "@/types/graph";

type SearchParams = Promise<{
  q?: string;
  school?: string;
  grade?: string;
  plan?: string;
}>;

export default async function StudentsLookupPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");

  const sp = await searchParams;
  const query = (sp.q ?? "").trim();
  const schoolFilter = sp.school?.trim() ?? "";
  const gradeFilter = sp.grade?.trim() ?? "";
  const planFilter = parsePlanFilter(sp.plan);

  const tenantId = await getActiveTenantId();
  const all = await listStudents(tenantId, persona);

  const visible = all.length;
  const filtered = applyFilters(all, {
    query,
    school: schoolFilter,
    grade: gradeFilter,
    plan: planFilter,
  }).sort((a, b) =>
    (a.preferredName ?? a.legalName).localeCompare(
      b.preferredName ?? b.legalName,
    ),
  );

  const headline = headlineFor(persona);
  const summaryCopy = summaryFor(persona, {
    visible,
    filteredCount: filtered.length,
    query,
    schoolFilter,
    gradeFilter,
    planFilter,
  });
  const activeChips = activeFilterChips({
    query,
    schoolFilter,
    gradeFilter,
    planFilter,
  });

  // Filter dropdowns scope to what the persona can see, so an admin sees
  // every school but a CM sees only their caseload's schools.
  const schools = uniqueSorted(all.map((s) => s.schoolName).filter(Boolean) as string[]);
  const grades = uniqueSorted(
    all.map((s) => s.gradeLevel).filter(Boolean) as string[],
  ).sort(naturalGradeSort);

  return (
    <PageShell density="compact">
      <PageHeader
        eyebrow={headline.eyebrow}
        title={headline.h1}
        description={summaryCopy}
      />

      <form
        action="/students"
        method="GET"
        className="flex flex-wrap items-center gap-2"
      >
        <div className="w-full sm:w-80">
          <SearchField
            name="q"
            defaultValue={query}
            placeholder="Search by name"
            aria-label="Search students by name"
          />
        </div>
        <FilterSelect
          name="school"
          defaultValue={schoolFilter}
          label="School"
          options={schools.map((s) => ({ value: s, label: s }))}
        />
        <FilterSelect
          name="grade"
          defaultValue={gradeFilter}
          label="Grade"
          options={grades.map((g) => ({ value: g, label: `Grade ${g}` }))}
        />
        <FilterSelect
          name="plan"
          defaultValue={planFilter ?? ""}
          label="Plan type"
          options={[
            { value: "iep", label: "Active IEP" },
            { value: "504", label: "Section 504" },
            { value: "child_find", label: "Child Find" },
          ]}
        />
        <Button type="submit" variant="outline">
          Apply
        </Button>
      </form>

      {activeChips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {activeChips.map((c) => (
            <FilterChip key={c.label} label={c.label} clearHref={c.clearHref} />
          ))}
          <FilterChipClear href="/students">Clear all</FilterChipClear>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          query={query}
          hasFilters={activeChips.length > 0}
        />
      ) : (
        <Panel className="overflow-hidden p-0">
          <RowList ariaLabel="Students">
            {filtered.map((s) => (
              <StudentLookupRow key={s.id} row={s} />
            ))}
          </RowList>
        </Panel>
      )}
    </PageShell>
  );
}

function StudentLookupRow({ row }: { row: StudentListRow }) {
  // Preferred name is the subject. Legal name is NOT a row field — it lives in
  // StudentHeaderBar progressive disclosure on the detail page, where the
  // user's about to act. Putting it in the row leaked identity surface area
  // every time the user scanned the list.
  const name = row.preferredName ?? row.legalName;
  // Case manager is dropped from the row context — admins disambiguate via
  // the CM filter; case managers are looking at their own roster and don't
  // need to read their own name on every line.
  const details: string[] = [];
  if (row.gradeLevel) details.push(`Grade ${row.gradeLevel}`);
  if (row.schoolName) details.push(row.schoolName);

  // Plan posture flows into the status dot — green for active IEP, info for
  // Child Find in progress, neutral for 504 / no plan. The right-side label
  // only earns its place when the dot can't carry the whole story (Child
  // Find, Section 504, or other non-default postures). For the common
  // active-IEP case the dot is enough; doubling up reads as visual noise.
  const tone = planToneFor(row.eligibilityType);
  // The active-IEP green dot already says "active plan." Repeating "Active
  // IEP" in the right column is a tautology. Only render the label when the
  // posture isn't the default — Child Find, Section 504, or other.
  const label = planLabelFor(row.eligibilityType);
  const statusLabel = label === "Active IEP" ? undefined : label;

  return (
    <EntityLookupRow
      name={name}
      details={details}
      statusLabel={statusLabel}
      statusTone={tone}
      href={`/students/${row.id}`}
      actionLabel="Open student"
    />
  );
}

function FilterSelect({
  name,
  defaultValue,
  label,
  options,
}: {
  name: string;
  defaultValue: string;
  label: string;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="inline-flex items-center gap-2">
      <span className="sr-only">{label}</span>
      <SelectField name={name} defaultValue={defaultValue} aria-label={label}>
        <option value="">{label}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </SelectField>
    </label>
  );
}

function EmptyState({
  query,
  hasFilters,
}: {
  query: string;
  hasFilters: boolean;
}) {
  return (
    <Panel className="p-8 text-center">
      <Body muted>
        {query
          ? `No students match “${query}.”`
          : hasFilters
            ? "No students match these filters."
            : "No students visible to you yet."}
      </Body>
      {query || hasFilters ? (
        <div className="mt-2">
          <FilterChipClear href="/students">
            Clear search and filters
          </FilterChipClear>
        </div>
      ) : (
        <Caption tone="subtle" className="mt-1">
          Your roster is built from your current assignments and team
          relationships.
        </Caption>
      )}
    </Panel>
  );
}

// --- Persona-aware header copy ----------------------------------------------

function headlineFor(persona: ActingPersona): { eyebrow: string; h1: string } {
  switch (persona.kind) {
    case "administrator":
      return { eyebrow: "Student lookup", h1: "Find a student" };
    case "case_manager":
      return { eyebrow: "My students", h1: "Find a student on your caseload" };
    case "special_ed_teacher":
      return {
        eyebrow: "Students in my scope",
        h1: "Find a student you teach or support",
      };
    case "gen_ed_teacher":
      return {
        eyebrow: "My students",
        h1: "Find a student in your classes",
      };
    case "related_service_provider":
      return {
        eyebrow: "Service roster",
        h1: "Find a student you serve",
      };
    case "evaluator":
      return {
        eyebrow: "Evaluation roster",
        h1: "Find a student in the evaluation pipeline",
      };
    default:
      return { eyebrow: "Students", h1: "Find a student" };
  }
}

function scopeLabel(persona: ActingPersona): string {
  switch (persona.kind) {
    case "administrator":
      return "visible district-wide";
    case "case_manager":
      return "connected to you";
    case "special_ed_teacher":
      return "connected to your schedule or services";
    case "gen_ed_teacher":
      return "in your class sections";
    case "related_service_provider":
      return "on your service roster";
    case "evaluator":
      return "in the evaluation pipeline";
    default:
      return "visible to you";
  }
}

function summaryFor(
  persona: ActingPersona,
  state: {
    visible: number;
    filteredCount: number;
    query: string;
    schoolFilter: string;
    gradeFilter: string;
    planFilter: PlanFilter | null;
  },
): string {
  const scope = scopeLabel(persona);
  const filteredApplied =
    state.query !== "" ||
    state.schoolFilter !== "" ||
    state.gradeFilter !== "" ||
    state.planFilter !== null;

  if (!filteredApplied) {
    return `${state.visible} student${state.visible === 1 ? "" : "s"} ${scope}.`;
  }
  if (state.query !== "") {
    return `${state.filteredCount} result${state.filteredCount === 1 ? "" : "s"} for “${state.query}” of ${state.visible} ${scope}.`;
  }
  return `${state.filteredCount} of ${state.visible} student${state.visible === 1 ? "" : "s"} ${scope}.`;
}

// --- Filter primitives ------------------------------------------------------

type PlanFilter = "iep" | "504" | "child_find";

function parsePlanFilter(value: string | undefined): PlanFilter | null {
  if (value === "iep" || value === "504" || value === "child_find") return value;
  return null;
}

function applyFilters(
  rows: StudentListRow[],
  f: {
    query: string;
    school: string;
    grade: string;
    plan: PlanFilter | null;
  },
): StudentListRow[] {
  const q = f.query.toLowerCase();
  return rows.filter((s) => {
    if (q) {
      const name = (s.preferredName ?? s.legalName).toLowerCase();
      const legal = s.legalName.toLowerCase();
      if (!name.includes(q) && !legal.includes(q)) return false;
    }
    if (f.school && s.schoolName !== f.school) return false;
    if (f.grade && s.gradeLevel !== f.grade) return false;
    if (f.plan) {
      const e = s.eligibilityType;
      if (f.plan === "iep" && e === "child_find_in_progress") return false;
      if (f.plan === "iep" && e === "section_504") return false;
      if (f.plan === "504" && e !== "section_504") return false;
      if (f.plan === "child_find" && e !== "child_find_in_progress") return false;
    }
    return true;
  });
}

function activeFilterChips(f: {
  query: string;
  schoolFilter: string;
  gradeFilter: string;
  planFilter: PlanFilter | null;
}): Array<{ label: string; clearHref: string }> {
  const chips: Array<{ label: string; clearHref: string }> = [];
  const base = new URLSearchParams();
  if (f.query) base.set("q", f.query);
  if (f.schoolFilter) base.set("school", f.schoolFilter);
  if (f.gradeFilter) base.set("grade", f.gradeFilter);
  if (f.planFilter) base.set("plan", f.planFilter);

  const withoutKey = (key: string): string => {
    const p = new URLSearchParams(base);
    p.delete(key);
    const s = p.toString();
    return s ? `/students?${s}` : "/students";
  };

  if (f.query) chips.push({ label: `Search: ${f.query}`, clearHref: withoutKey("q") });
  if (f.schoolFilter)
    chips.push({ label: f.schoolFilter, clearHref: withoutKey("school") });
  if (f.gradeFilter)
    chips.push({ label: `Grade ${f.gradeFilter}`, clearHref: withoutKey("grade") });
  if (f.planFilter) {
    const labels: Record<PlanFilter, string> = {
      iep: "Active IEP",
      "504": "Section 504",
      child_find: "Child Find",
    };
    chips.push({ label: labels[f.planFilter], clearHref: withoutKey("plan") });
  }
  return chips;
}

function planLabelFor(eligibilityType: string): string {
  if (eligibilityType === "child_find_in_progress") return "Child Find";
  if (eligibilityType === "section_504") return "Section 504";
  return "Active IEP";
}

function planToneFor(
  eligibilityType: string,
): "passing" | "ready" | "neutral" {
  if (eligibilityType === "child_find_in_progress") return "ready";
  if (eligibilityType === "section_504") return "neutral";
  return "passing";
}

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));
}

function naturalGradeSort(a: string, b: string): number {
  const order = ["pk", "k", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
  const ai = order.indexOf(a.toLowerCase());
  const bi = order.indexOf(b.toLowerCase());
  if (ai !== -1 && bi !== -1) return ai - bi;
  return a.localeCompare(b);
}
