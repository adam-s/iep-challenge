// AddPersonPageView — presentation for /people/new. Dumb: renders an
// AddPersonPageVM, no API access (component-logic-separation.md). Shows the
// AddPersonForm when the gate allows, else the denial empty-state. The
// breadcrumb arrives pre-rendered from the thin page.
import type { ReactNode } from "react";
import { EmptyState, PageHeader, PageShell, Text } from "@plugin/ui";
import { AddPersonForm } from "./components/AddPersonForm.js";
import type { AddPersonPageVM } from "./addPersonViewModel.js";
import styles from "./AddPersonPage.module.css";

export function AddPersonPageView({
  vm,
  breadcrumb,
}: {
  readonly vm: AddPersonPageVM;
  readonly breadcrumb: ReactNode;
}): ReactNode {
  return (
    <PageShell>
      <main className={styles.main} data-component="add-person-page">
        <PageHeader
          eyebrow="District directory"
          title="Add a person"
          {...(vm.decision.ok ? {} : { subtitle: vm.decision.short })}
          breadcrumb={breadcrumb}
        />
        <div data-page-body className={styles.body}>
          <div className={styles.card}>
            {vm.decision.ok ? (
              <AddPersonForm
                {...(vm.initialIntent !== undefined
                  ? { initialIntent: vm.initialIntent }
                  : {})}
                {...(vm.linkToMatter !== undefined
                  ? { linkToMatter: vm.linkToMatter }
                  : {})}
                assignableGuardians={vm.assignableGuardians}
              />
            ) : (
              <EmptyState>
                <Text role="prose" as="p">
                  {vm.decision.short}
                </Text>
                <Text role="prose" as="p">
                  {vm.decision.long}
                </Text>
              </EmptyState>
            )}
          </div>
        </div>
      </main>
    </PageShell>
  );
}
