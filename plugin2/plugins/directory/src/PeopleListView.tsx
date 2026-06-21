// PeopleListView — presentation for the /people directory landing. Dumb:
// renders a PeopleListVM, no API access (component-logic-separation.md).
import type { ReactNode } from "react";
import {
  Avatar,
  EmptyState,
  FilterBar,
  PageHeader,
  PageShell,
  Text,
  personaKindToAvatarTone,
  type SortOption,
} from "@plugin/ui";
import { AddPersonButton } from "./AddPersonButton.js";
import type { PeopleListVM } from "./peopleListViewModel.js";
import styles from "./PeopleListPage.module.css";

const SORT_OPTIONS: readonly SortOption[] = [
  { value: "name-asc", label: "Name A→Z" },
  { value: "name-desc", label: "Name Z→A" },
  { value: "kind", label: "Role" },
];

export function PeopleListView({ vm }: { vm: PeopleListVM }): ReactNode {
  return (
    <PageShell>
      <main className={styles.main} data-component="people-list-page">
        <PageHeader
          eyebrow={vm.eyebrow}
          title={vm.title}
          subtitle={vm.subtitle}
          {...(vm.isStaff
            ? {
                action: vm.canAddPerson.ok ? (
                  <AddPersonButton />
                ) : (
                  <AddPersonButton disabledReason={vm.canAddPerson.reason} />
                ),
              }
            : {})}
        />
        <div data-page-body className={styles.body}>
          <div className={styles.card}>
            <FilterBar
              searchPlaceholder="Search people by name or role…"
              sortOptions={SORT_OPTIONS}
              defaultSort={vm.defaultSort}
            />
            {vm.isEmpty ? (
              <EmptyState>
                No people match{vm.query.length > 0 ? ` "${vm.query}"` : ""}.
              </EmptyState>
            ) : (
              vm.rows.map((party) => (
                <a
                  key={party.id}
                  href={`/people/${party.id}`}
                  className={styles.row}
                  data-component="people-list-row"
                >
                  <Avatar
                    initials={party.initials}
                    tone={personaKindToAvatarTone(party.kind)}
                    size={32}
                  />
                  <div className={styles.rowBody}>
                    <Text role="body-row" as="span">
                      {party.displayName}
                    </Text>
                    <Text role="meta" as="span">
                      {party.subline}
                    </Text>
                  </div>
                  <span className={styles.kind}>{party.kindLabel}</span>
                </a>
              ))
            )}
          </div>
        </div>
      </main>
    </PageShell>
  );
}
