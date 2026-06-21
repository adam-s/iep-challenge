"use client";

/**
 * PeopleWorkspace — admin people directory (M7 rewrite).
 *
 * Reduced from ~608 lines to its honest core via the new
 * `EntityListWorkspace` primitive. Dropped: saved-view
 * tabs that just filtered by kind (left-rail facet covers
 * that), the empty "Activity" inner tab, the
 * "Status / Added" facet placeholders, the breakdown
 * widget that duplicated the role counts, and the
 * "Quick add" widget that did nothing.
 *
 * Kept: the per-person row + the Add-person drawer.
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
  Field,
  FormError,
  Select,
  TextInput,
  useNavigation,
  useServerAction,
  type DataTableColumn,
  type DensityValue,
  type FacetColumnSpec,
  type PageToolbarFilterChip,
} from "@plugin/ui";
import { addPersonActionRef } from "@plugin/plugin-directory/apiRefs";

interface PersonRow {
  readonly id: string;
  readonly displayName: string;
  readonly kind: string;
}

const KIND_LABEL: Record<string, string> = {
  case_manager: "Case manager",
  special_ed_teacher: "Special-ed teacher",
  gen_ed_teacher: "Gen-ed teacher",
  related_service_provider: "Related service provider",
  family: "Family / guardian",
  student: "Student",
  administrator: "Administrator",
  evaluator: "Evaluator",
  auditor: "Auditor",
};

const KIND_ORDER: readonly string[] = [
  "case_manager",
  "special_ed_teacher",
  "gen_ed_teacher",
  "related_service_provider",
  "family",
  "student",
  "administrator",
  "evaluator",
  "auditor",
];

export interface PeopleWorkspaceProps {
  readonly people: readonly PersonRow[];
  readonly personaKinds: readonly string[];
}

export function PeopleWorkspace(props: PeopleWorkspaceProps): ReactNode {
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<Set<string>>(() => new Set());
  const [density, setDensity] = useState<DensityValue>("regular");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return props.people.filter((p) => {
      if (kindFilter.size > 0 && !kindFilter.has(p.kind)) return false;
      if (q.length === 0) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        (KIND_LABEL[p.kind] ?? p.kind).toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      );
    });
  }, [props.people, query, kindFilter]);

  const kindCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of props.people) {
      m.set(p.kind, (m.get(p.kind) ?? 0) + 1);
    }
    return m;
  }, [props.people]);

  const toggleKind = (k: string): void => {
    setKindFilter((cur) => {
      const next = new Set(cur);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };

  const facets: FacetColumnSpec[] = [
    {
      id: "role",
      title: "Role",
      items: KIND_ORDER.filter((k) => kindCounts.has(k)).map((k) => ({
        value: k,
        label: KIND_LABEL[k] ?? k,
        count: kindCounts.get(k) ?? 0,
      })),
      selected: kindFilter,
      onToggle: toggleKind,
      onClear: () => setKindFilter(new Set()),
    },
  ];

  const filterChips: PageToolbarFilterChip[] = [...kindFilter].map((k) => ({
    id: k,
    label: KIND_LABEL[k] ?? k,
    active: true,
    onClick: () => toggleKind(k),
  }));

  const columns: DataTableColumn<PersonRow>[] = [
    {
      id: "name",
      header: "Name",
      sortValue: (p) => p.displayName,
      minWidth: 260,
      cell: (p) => (
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={p.displayName} size="sm" />
          <div className="min-w-0">
            <div className="truncate font-medium text-ink">{p.displayName}</div>
            <div
              className="truncate"
              style={{
                color: "var(--ui-muted)",
                fontSize: "var(--ui-text-label)",
                lineHeight: "var(--ui-text-label-leading)",
              }}
            >
              {KIND_LABEL[p.kind] ?? p.kind}
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "role",
      header: "Role",
      sortValue: (p) => KIND_LABEL[p.kind] ?? p.kind,
      width: 220,
      cell: (p) => (
        <Badge tone={kindToTone(p.kind)} appearance="subtle" size="md">
          {KIND_LABEL[p.kind] ?? p.kind}
        </Badge>
      ),
    },
    {
      id: "id",
      header: "ID",
      sortValue: (p) => p.id,
      width: 160,
      cell: (p) => (
        <code
          style={{
            fontSize: "var(--ui-text-meta)",
            color: "var(--ui-muted)",
          }}
        >
          {p.id}
        </code>
      ),
    },
  ];

  const hasAnyFilter = kindFilter.size > 0;
  const isFiltered =
    props.people.length > 0 && (query.length > 0 || hasAnyFilter);

  return (
    <>
      <EntityListWorkspace<PersonRow>
        icon="👥"
        title="People directory"
        meta={
          <span>
            {props.people.length} people across {kindCounts.size} roles · Staff
            + family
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
              + Add person
            </Button>
          </>
        }
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search people by name, role, ID…"
        filterChips={filterChips}
        density={density}
        onDensityChange={setDensity}
        facets={facets}
        columns={columns}
        rows={filtered}
        rowKey={(p) => p.id}
        initialSort={{ columnId: "name", direction: "asc" }}
        rosterStats={[
          { label: "Total people", value: String(props.people.length) },
          { label: "Distinct roles", value: String(kindCounts.size) },
          { label: "Showing", value: String(filtered.length) },
        ]}
        emptyState={
          isFiltered ? (
            <EmptyState
              title="No people match your filters"
              description="Clear the active filters or the search to see every person in the directory."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setKindFilter(new Set());
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="No people in the directory yet"
              description="Add the first staff member or family contact to start building the IEP team."
              action={
                <Button variant="solid" onClick={() => setDrawerOpen(true)}>
                  + Add first person
                </Button>
              }
            />
          )
        }
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        ariaLabel="Add person"
        width="md"
        header={
          <div>
            <div
              className="font-semibold"
              style={{
                color: "var(--ui-ink)",
                fontSize: "var(--ui-text-title)",
                lineHeight: "var(--ui-text-title-leading)",
              }}
            >
              Add person
            </div>
            <div
              className="mt-0.5"
              style={{
                color: "var(--ui-muted)",
                fontSize: "var(--ui-text-meta)",
              }}
            >
              Staff or family — person becomes available to assign as a team
              member or link as a guardian.
            </div>
          </div>
        }
      >
        <AddPersonForm
          personaKinds={props.personaKinds}
          onSuccess={() => setDrawerOpen(false)}
        />
      </Drawer>
    </>
  );
}

/* ── helpers ─────────────────────────────────────────────────── */

function AddPersonForm(props: {
  personaKinds: readonly string[];
  onSuccess: () => void;
}): ReactNode {
  const router = useNavigation();
  const addPerson = useServerAction(addPersonActionRef);
  const [displayName, setDisplayName] = useState("");
  const [kind, setKind] = useState<string>(
    props.personaKinds[0] ?? "case_manager",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    setError(null);
    const trimmed = displayName.trim();
    if (trimmed.length === 0) {
      setError("Display name is required.");
      return;
    }
    const id = slugifyId(trimmed);
    startTransition(async () => {
      const result = await addPerson({
        id,
        kind: kind as Parameters<typeof addPerson>[0]["kind"],
        displayName: trimmed,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDisplayName("");
      router.refresh();
      props.onSuccess();
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-4"
      data-form="add-person"
    >
      <Field label="Display name" required>
        <TextInput
          name="displayName"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="e.g. Sam Davies"
          autoComplete="off"
        />
      </Field>
      <Field label="Role" required>
        <Select
          name="kind"
          value={kind}
          onChange={(v) => setKind(v)}
          searchable
          options={props.personaKinds.map((k) => ({
            value: k,
            label: KIND_LABEL[k] ?? k,
          }))}
        />
      </Field>
      <FormError error={error} />
      <ButtonBar>
        <Button
          type="submit"
          variant="solid"
          loading={pending}
          disabled={displayName.trim().length === 0}
        >
          Add person
        </Button>
      </ButtonBar>
    </form>
  );
}

function slugifyId(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 20);
  const tail = Math.random().toString(36).slice(2, 5);
  return `${base || "p"}-${tail}`;
}

function kindToTone(
  kind: string,
):
  | "accent"
  | "neutral"
  | "success"
  | "warn"
  | "danger"
  | "info" {
  switch (kind) {
    case "administrator":
      return "accent";
    case "case_manager":
      return "info";
    case "special_ed_teacher":
    case "gen_ed_teacher":
      return "success";
    case "family":
      return "warn";
    case "student":
      return "neutral";
    case "evaluator":
    case "related_service_provider":
      return "info";
    default:
      return "neutral";
  }
}
