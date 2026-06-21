"use client";

/**
 * StudentsWorkspace — admin student directory (M7 rewrite).
 *
 * Reduced from ~890 lines to its honest core via the new
 * `EntityListWorkspace` primitive. The redundant chrome —
 * saved-view tabs that just set one facet, breakdown
 * widgets that duplicate the left-rail facet counts, the
 * empty "Activity" inner tab — was audited away.
 *
 * Kept: per-student row + Add-student drawer (the drawer
 * is real provisioning UX worth its bytes).
 */
import { useMemo, useState, useTransition, type ReactNode } from "react";
import {
  Avatar,
  Badge,
  Button,
  ButtonBar,
  Drawer,
  EmptyState,
  EntityListWorkspace,
  Eyebrow,
  Field,
  FormError,
  Link,
  Meta,
  Select,
  StatusDot,
  TextInput,
  useNavigation,
  useServerAction,
  type BadgeTone,
  type DataTableColumn,
  type DensityValue,
  type FacetColumnSpec,
  type PageToolbarFilterChip,
  type StatusDotTone,
} from "@plugin/ui";
import { addStudentActionRef } from "@plugin/plugin-meetings/apiRefs";
import { addPersonActionRef } from "@plugin/plugin-directory/apiRefs";

export type StudentStatus = "missing_cm" | "missing_teacher" | "complete";

export interface StudentRow {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly grade: string | null;
  readonly dateOfBirth: string;
  readonly homeLanguage: string;
  readonly guardianNames: readonly string[];
  readonly status: StudentStatus;
}

interface FamilyCandidate {
  readonly id: string;
  readonly displayName: string;
}

const STATUS_TONE: Record<
  StudentStatus,
  { tone: BadgeTone & StatusDotTone; label: string }
> = {
  missing_cm: { tone: "danger", label: "Missing case manager" },
  missing_teacher: { tone: "warn", label: "Missing teacher" },
  complete: { tone: "success", label: "Team complete" },
};

const STATUS_ORDER: readonly StudentStatus[] = [
  "missing_cm",
  "missing_teacher",
  "complete",
];

export interface StudentsWorkspaceProps {
  readonly students: readonly StudentRow[];
  readonly familyCandidates: readonly FamilyCandidate[];
}

export function StudentsWorkspace(
  props: StudentsWorkspaceProps,
): ReactNode {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<Set<StudentStatus>>(
    () => new Set(),
  );
  const [gradeFilter, setGradeFilter] = useState<Set<string>>(() => new Set());
  const [languageFilter, setLanguageFilter] = useState<Set<string>>(
    () => new Set(),
  );
  const [density, setDensity] = useState<DensityValue>("regular");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return props.students.filter((s) => {
      if (statusFilter.size > 0 && !statusFilter.has(s.status)) return false;
      if (gradeFilter.size > 0 && !gradeFilter.has(s.grade ?? "—")) return false;
      if (languageFilter.size > 0 && !languageFilter.has(s.homeLanguage))
        return false;
      if (q.length === 0) return true;
      const hay = `${s.firstName} ${s.lastName} ${s.grade ?? ""} ${
        s.homeLanguage
      } ${s.guardianNames.join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }, [props.students, query, statusFilter, gradeFilter, languageFilter]);

  const statusCounts = countBy(props.students, (s) => s.status);
  const gradeCounts = countBy(props.students, (s) => s.grade ?? "—");
  const languageCounts = countBy(props.students, (s) => s.homeLanguage);

  const toggleStatus = (s: string): void =>
    toggleSet(setStatusFilter, s as StudentStatus);
  const toggleGrade = (g: string): void => toggleSet(setGradeFilter, g);
  const toggleLanguage = (l: string): void => toggleSet(setLanguageFilter, l);

  const facets: FacetColumnSpec[] = [
    {
      id: "status",
      title: "Status",
      items: STATUS_ORDER.filter((s) => statusCounts.has(s)).map((s) => ({
        value: s,
        label: STATUS_TONE[s].label,
        count: statusCounts.get(s) ?? 0,
        tone: STATUS_TONE[s].tone,
      })),
      selected: statusFilter,
      onToggle: toggleStatus,
      onClear: () => setStatusFilter(new Set()),
    },
    {
      id: "grade",
      title: "Grade",
      items: [...gradeCounts.keys()]
        .sort(sortGrade)
        .map((g) => ({
          value: g,
          label: g === "—" ? "No grade" : `Grade ${g}`,
          count: gradeCounts.get(g) ?? 0,
        })),
      selected: gradeFilter,
      onToggle: toggleGrade,
      onClear: () => setGradeFilter(new Set()),
    },
    {
      id: "language",
      title: "Language",
      defaultOpen: false,
      items: [...languageCounts.keys()].sort().map((l) => ({
        value: l,
        label: l,
        count: languageCounts.get(l) ?? 0,
      })),
      selected: languageFilter,
      onToggle: toggleLanguage,
      onClear: () => setLanguageFilter(new Set()),
    },
  ];

  const filterChips: PageToolbarFilterChip[] = [
    ...[...statusFilter].map((s) => ({
      id: `status:${s}`,
      label: STATUS_TONE[s].label,
      active: true,
      onClick: () => toggleStatus(s),
    })),
    ...[...gradeFilter].map((g) => ({
      id: `grade:${g}`,
      label: `Grade ${g}`,
      active: true,
      onClick: () => toggleGrade(g),
    })),
    ...[...languageFilter].map((l) => ({
      id: `lang:${l}`,
      label: l,
      active: true,
      onClick: () => toggleLanguage(l),
    })),
  ];

  const columns: DataTableColumn<StudentRow>[] = [
    {
      id: "name",
      header: "Name",
      sortValue: (s) => `${s.lastName} ${s.firstName}`,
      minWidth: 240,
      cell: (s) => (
        <Link
          href={`/students/${s.id}`}
          className="flex items-center gap-3 min-w-0 no-underline hover:underline"
        >
          <Avatar name={`${s.firstName} ${s.lastName}`} size="sm" />
          <div className="min-w-0">
            <div className="truncate font-medium text-ink">
              {s.firstName} {s.lastName}
            </div>
            <div className="truncate text-label text-muted">
              DOB {s.dateOfBirth} · {String(computeAgeYears(s.dateOfBirth))}{" "}
              yrs
            </div>
          </div>
        </Link>
      ),
    },
    {
      id: "grade",
      header: "Grade",
      align: "right",
      numeric: true,
      sortValue: (s) => (s.grade !== null ? Number(s.grade) : null),
      width: 80,
      cell: (s) => s.grade,
    },
    {
      id: "language",
      header: "Language",
      sortValue: (s) => s.homeLanguage,
      width: 120,
      cell: (s) => s.homeLanguage,
    },
    {
      id: "guardians",
      header: "Guardians",
      sortValue: (s) => s.guardianNames[0] ?? null,
      minWidth: 200,
      cell: (s) =>
        s.guardianNames.length === 0 ? null : s.guardianNames.join(", "),
    },
    {
      id: "status",
      header: "Status",
      sortValue: (s) =>
        s.status === "missing_cm" ? 0 : s.status === "missing_teacher" ? 1 : 2,
      width: 200,
      cell: (s) => {
        const t = STATUS_TONE[s.status];
        return (
          <span className="inline-flex items-center gap-1.5">
            <StatusDot tone={t.tone} title={t.label} />
            <Badge tone={t.tone} appearance="subtle" size="md">
              {t.label}
            </Badge>
          </span>
        );
      },
    },
  ];

  const hasAnyFilter =
    statusFilter.size > 0 || gradeFilter.size > 0 || languageFilter.size > 0;
  const isFiltered =
    props.students.length > 0 && (query.length > 0 || hasAnyFilter);

  return (
    <>
      <EntityListWorkspace<StudentRow>
        icon="🎓"
        title="Students"
        meta={
          <span>
            {props.students.length} in system across {gradeCounts.size} grades ·{" "}
            {languageCounts.size} home languages
          </span>
        }
        actions={
          <>
            <Button variant="outline" size="sm">
              Export
            </Button>
            <Button
              variant="solid"
              size="sm"
              onClick={() => setDrawerOpen(true)}
            >
              + Add student
            </Button>
          </>
        }
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search students by name, language, guardian…"
        filterChips={filterChips}
        density={density}
        onDensityChange={setDensity}
        facets={facets}
        columns={columns}
        rows={filtered}
        rowKey={(s) => s.id}
        initialSort={{ columnId: "name", direction: "asc" }}
        rosterStats={[
          { label: "Total students", value: String(props.students.length) },
          { label: "Distinct grades", value: String(gradeCounts.size) },
          { label: "Showing", value: String(filtered.length) },
        ]}
        emptyState={
          isFiltered ? (
            <EmptyState
              title="No students match your filters"
              description="Clear the active filters or the search to see every student in the roster."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setStatusFilter(new Set());
                    setGradeFilter(new Set());
                    setLanguageFilter(new Set());
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="No students yet"
              description="Federal law requires every IEP student to have a parent or guardian on file. The Add-student form lets you create the parent inline if none exist in the directory yet."
              action={
                <Button variant="solid" onClick={() => setDrawerOpen(true)}>
                  + Add first student
                </Button>
              }
            />
          )
        }
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        ariaLabel="Add student"
        width="lg"
        header={
          <div>
            <div className="text-title font-semibold text-ink">
              Add student
            </div>
            <div className="mt-0.5 text-meta text-muted">
              Federal IDEA (§300.300 / §300.322) requires at least one guardian
              — linked atomically with the student.
            </div>
          </div>
        }
      >
        <AddStudentForm
          familyCandidates={props.familyCandidates}
          onSuccess={() => setDrawerOpen(false)}
        />
      </Drawer>
    </>
  );
}

/* ── helpers ─────────────────────────────────────────────────── */

function countBy<T>(items: readonly T[], key: (t: T) => string): Map<string, number> {
  const out = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}

function toggleSet<T extends string>(
  setter: React.Dispatch<React.SetStateAction<Set<T>>>,
  value: T,
): void {
  setter((cur) => {
    const next = new Set(cur);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    return next;
  });
}

function sortGrade(a: string, b: string): number {
  if (a === "—") return 1;
  if (b === "—") return -1;
  const na = Number(a);
  const nb = Number(b);
  if (Number.isNaN(na) || Number.isNaN(nb)) return a.localeCompare(b);
  return na - nb;
}

function computeAgeYears(dob: string): number {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age;
}

function slugifyStudentId(firstName: string, lastName: string): string {
  return slugifyPersonId("s", firstName, lastName);
}

function slugifyPersonId(
  prefix: string,
  firstName: string,
  lastName: string,
): string {
  const base = `${firstName} ${lastName}`
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 20);
  const tail = Math.random().toString(36).slice(2, 5);
  return `${prefix}-${base || "x"}-${tail}`;
}

/* ── Add-student form ────────────────────────────────────────── */

function AddStudentForm(props: {
  familyCandidates: readonly FamilyCandidate[];
  onSuccess: () => void;
}): ReactNode {
  const router = useNavigation();
  const addStudent = useServerAction(addStudentActionRef);
  const addPerson = useServerAction(addPersonActionRef);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [grade, setGrade] = useState("");
  const [homeLanguage, setHomeLanguage] = useState("English");
  const [guardianMode, setGuardianMode] = useState<"existing" | "new">(
    props.familyCandidates.length > 0 ? "existing" : "new",
  );
  const [guardianPersonId, setGuardianPersonId] = useState<string>(
    props.familyCandidates[0]?.id ?? "",
  );
  const [newGuardianFirst, setNewGuardianFirst] = useState("");
  const [newGuardianLast, setNewGuardianLast] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    setError(null);
    const f = firstName.trim();
    const l = lastName.trim();
    if (f.length === 0 || l.length === 0) {
      setError("Student first and last name are required.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      setError("Date of birth must be YYYY-MM-DD.");
      return;
    }
    let resolvedGuardianId = guardianPersonId;
    let createNewGuardian: { id: string; displayName: string } | null = null;
    if (guardianMode === "new") {
      const gf = newGuardianFirst.trim();
      const gl = newGuardianLast.trim();
      if (gf.length === 0 || gl.length === 0) {
        setError("New parent's first and last name are required.");
        return;
      }
      const newId = slugifyPersonId("p", gf, gl);
      createNewGuardian = { id: newId, displayName: `${gf} ${gl}` };
      resolvedGuardianId = newId;
    } else if (resolvedGuardianId.length === 0) {
      setError("Pick an existing guardian or add a new one.");
      return;
    }
    const id = slugifyStudentId(f, l);
    startTransition(async () => {
      if (createNewGuardian !== null) {
        const guardianResult = await addPerson({
          id: createNewGuardian.id,
          kind: "family",
          displayName: createNewGuardian.displayName,
        });
        if (!guardianResult.ok) {
          setError(guardianResult.error);
          return;
        }
      }
      const result = await addStudent({
        id,
        firstName: f,
        lastName: l,
        dateOfBirth,
        grade: grade.trim().length > 0 ? grade.trim() : null,
        homeLanguage: homeLanguage.trim() || "English",
        guardianPersonId: resolvedGuardianId,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setFirstName("");
      setLastName("");
      setDateOfBirth("");
      setGrade("");
      setNewGuardianFirst("");
      setNewGuardianLast("");
      router.refresh();
      props.onSuccess();
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      data-form="add-student"
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="First name" required>
          <TextInput
            name="firstName"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="e.g. Maya"
            autoComplete="off"
          />
        </Field>
        <Field label="Last name" required>
          <TextInput
            name="lastName"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="e.g. Lopez"
            autoComplete="off"
          />
        </Field>
        <Field label="Date of birth" required>
          <TextInput
            name="dateOfBirth"
            type="date"
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label="Grade">
          <TextInput
            name="grade"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            placeholder="e.g. 4"
            autoComplete="off"
          />
        </Field>
        <Field label="Home language" required>
          <TextInput
            name="homeLanguage"
            value={homeLanguage}
            onChange={(e) => setHomeLanguage(e.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label="First guardian" required>
          <Select
            name="guardianPersonId"
            value={guardianMode === "new" ? "__add_new__" : guardianPersonId}
            onChange={(v) => {
              if (v === "__add_new__") {
                setGuardianMode("new");
              } else {
                setGuardianMode("existing");
                setGuardianPersonId(v);
              }
            }}
            searchable
            placeholder={
              props.familyCandidates.length > 0
                ? "Pick a guardian or add new"
                : "+ Add a new parent"
            }
            options={[
              ...props.familyCandidates.map((c) => ({
                value: c.id,
                label: c.displayName,
              })),
              { value: "__add_new__", label: "+ Add new parent…" },
            ]}
          />
        </Field>
      </div>
      {guardianMode === "new" && (
        <div
          className="grid grid-cols-1 gap-4 rounded-md border border-hairline bg-canvas-soft p-3 md:grid-cols-2"
          data-new-guardian-fields="true"
        >
          <div className="md:col-span-2">
            <Eyebrow as="p">New parent</Eyebrow>
            <Meta tone="subtle" as="p" className="mt-0.5">
              Creates a directory entry with kind=family, then links them to
              the new student in one submit.
            </Meta>
          </div>
          <Field label="Parent first name" required>
            <TextInput
              name="newGuardianFirstName"
              value={newGuardianFirst}
              onChange={(e) => setNewGuardianFirst(e.target.value)}
              placeholder="e.g. Sofía"
              autoComplete="off"
            />
          </Field>
          <Field label="Parent last name" required>
            <TextInput
              name="newGuardianLastName"
              value={newGuardianLast}
              onChange={(e) => setNewGuardianLast(e.target.value)}
              placeholder="e.g. Castellanos"
              autoComplete="off"
            />
          </Field>
        </div>
      )}
      <FormError error={error} />
      <ButtonBar>
        <Button
          type="submit"
          variant="solid"
          loading={pending}
          disabled={
            firstName.trim().length === 0 ||
            lastName.trim().length === 0 ||
            dateOfBirth.length === 0 ||
            (guardianMode === "existing" && guardianPersonId.length === 0) ||
            (guardianMode === "new" &&
              (newGuardianFirst.trim().length === 0 ||
                newGuardianLast.trim().length === 0))
          }
        >
          Add student
        </Button>
      </ButtonBar>
    </form>
  );
}
