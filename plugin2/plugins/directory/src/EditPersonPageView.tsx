// EditPersonPageView — presentation for /people/:id/edit. Dumb: renders a
// (ready) EditPersonPageVM, no API access (component-logic-separation.md).
// Shows the EditPersonForm when the gate allows + the row is editable, else the
// denial / seed-locked empty-state. The breadcrumb arrives pre-rendered.
import type { ReactNode } from "react";
import { EmptyState, PageHeader, PageShell, Text } from "@plugin/ui";
import { EditPersonForm } from "./components/EditPersonForm.js";
import type { EditPersonPageVM } from "./editPersonViewModel.js";
import styles from "./AddPersonPage.module.css";

type ReadyVM = Extract<EditPersonPageVM, { kind: "ready" }>;

export function EditPersonPageView({
  vm,
  breadcrumb,
}: {
  readonly vm: ReadyVM;
  readonly breadcrumb: ReactNode;
}): ReactNode {
  return (
    <PageShell>
      <main className={styles.main} data-component="edit-person-page">
        <PageHeader
          eyebrow="Edit person"
          title={vm.displayName}
          {...(vm.decision.ok ? {} : { subtitle: vm.decision.short })}
          breadcrumb={breadcrumb}
        />
        <div data-page-body className={styles.body}>
          <div className={styles.card}>
            {!vm.decision.ok ? (
              <EmptyState>
                <Text role="prose" as="p">
                  {vm.decision.short}
                </Text>
                <Text role="prose" as="p">
                  {vm.decision.long}
                </Text>
              </EmptyState>
            ) : vm.isSeed ? (
              <EmptyState>
                <Text role="prose" as="p">
                  <strong>{vm.displayName}</strong> is configured by the
                  district and can&apos;t be edited here. People added in-app
                  can be edited from this page.
                </Text>
              </EmptyState>
            ) : (
              <EditPersonForm
                initial={{
                  partyId: vm.partyId,
                  displayName: vm.displayName,
                  role: vm.role,
                  initials: vm.initials,
                }}
              />
            )}
          </div>
        </div>
      </main>
    </PageShell>
  );
}
