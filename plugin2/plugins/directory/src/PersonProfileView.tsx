// PersonProfileView — presentation for the /people/:id profile. Dumb: renders
// a (ready) PersonProfileVM, no API access (component-logic-separation.md). The
// breadcrumb arrives pre-rendered from the thin page.
import type { ReactNode } from "react";
import {
  Avatar,
  Button,
  PageHeader,
  PageShell,
  Text,
  WorkspaceCard,
  personaKindToAvatarTone,
} from "@plugin/ui";
import type { PersonProfileVM } from "./personProfileViewModel.js";
import styles from "./PersonProfilePage.module.css";

type ReadyVM = Extract<PersonProfileVM, { kind: "ready" }>;

export function PersonProfileView({
  vm,
  breadcrumb,
}: {
  readonly vm: ReadyVM;
  readonly breadcrumb: ReactNode;
}): ReactNode {
  return (
    <PageShell>
      <main className={styles.main} data-component="person-profile-page">
        <PageHeader
          title={vm.displayName}
          breadcrumb={breadcrumb}
          leading={
            <Avatar
              initials={vm.initials}
              tone={personaKindToAvatarTone(vm.personaKind)}
              size={56}
            />
          }
          metaLine={
            <Text role="meta" as="span">
              {vm.role}
            </Text>
          }
          action={
            vm.canEdit.ok ? (
              <a
                href={`/people/${vm.partyId}/edit`}
                data-act="directory.updatePerson"
                className={styles.editLink}
              >
                <Button type="button" variant="secondary">
                  Edit
                </Button>
              </a>
            ) : null
          }
        />

        <div data-page-body className={styles.body}>
          <WorkspaceCard label="Linked matters" count={vm.linkRows.length}>
            {vm.linkRows.length === 0 ? (
              <div className={styles.emptyState}>
                <Text role="meta" as="span">
                  No active links.
                </Text>
              </div>
            ) : (
              vm.linkRows.map((r) => (
                <a
                  key={r.id}
                  href={`/matters/${r.matterId}`}
                  className={styles.linkRow}
                  data-component="person-profile-matter-link"
                >
                  <Text role="meta" as="span" color="var(--ui-muted)">
                    {r.relationship}
                  </Text>
                  <Text role="body-row" as="span">
                    {r.matterTitle}
                  </Text>
                </a>
              ))
            )}
          </WorkspaceCard>
        </div>
      </main>
    </PageShell>
  );
}
