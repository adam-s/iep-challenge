import type { ReactNode } from "react";
import {
  Button,
  EmptyState,
  FilterBar,
  Text,
  appendFilterParams,
  applyQueryFilter,
  applySort,
  formatFilteredCount,
  type Comparator,
  type SortOption,
} from "@plugin/ui";
import type { DocumentSummary, DocumentType } from "../mockData.js";
import { composeMeetingNoticeAction } from "../meetingNoticeComposerActions.js";
import { DocumentRow } from "./DocumentRow.js";
import styles from "./FilesTab.module.css";

interface FilesTabProps {
  readonly matterId: string;
  readonly documents: readonly DocumentSummary[];
  readonly selectedDocId: string | undefined;
  readonly query: string;
  readonly sort: string;
  // When the matter has an ARD freshly in `proposed` and the
  // viewer can fire meeting-notice.create, this is that ARD's id.
  // Renders the "Compose meeting notice" affordance inline above
  // the docs list — same affordance as on the workflow detail
  // page, surfaced on the parallel "files" surface so Casey can
  // reach it from either path.
  readonly composeNoticeWorkflowId?: string;
}

const SORT_OPTIONS: readonly SortOption[] = [
  { value: "recent", label: "Most recent" },
  { value: "oldest", label: "Oldest" },
  { value: "title-asc", label: "Title A→Z" },
  { value: "title-desc", label: "Title Z→A" },
  { value: "type", label: "Type" },
];

const DEFAULT_SORT = "recent";

const TYPE_LABEL_FOR_SEARCH: Record<DocumentType, string> = {
  pwn: "pwn notice prior written action",
  procedural_safeguards: "procedural safeguards",
  iep: "iep individualized education program",
  consent_evaluation: "consent evaluation",
  consent_placement: "consent placement",
  consent_records_release: "consent records",
  evaluation_report: "evaluation report eval",
  eligibility_determination: "eligibility",
  mdr: "manifestation determination mdr",
  fba_bip: "fba bip behavior",
  transition_plan: "transition",
  progress_report: "progress",
  administrative_data: "administrative data admin",
  service_log_summary: "service log",
  reed: "reed reevaluation",
  meeting_notice: "meeting notice",
  meeting_notes: "meeting notes",
  message: "message",
  phone_log: "phone log call",
  lesson: "lesson",
  modified_lesson: "modified lesson differentiated",
  curriculum_unit: "unit curriculum",
  student_work_sample: "work sample student",
  assessment_result: "assessment result",
};

const DOCUMENT_COMPARATORS: Readonly<
  Record<string, Comparator<DocumentSummary>>
> = {
  recent: (a, b) => (a.updatedAt < b.updatedAt ? 1 : -1),
  oldest: (a, b) => (a.updatedAt < b.updatedAt ? -1 : 1),
  "title-asc": (a, b) => a.title.localeCompare(b.title),
  "title-desc": (a, b) => b.title.localeCompare(a.title),
  type: (a, b) => {
    const t = a.type.localeCompare(b.type);
    return t !== 0 ? t : a.title.localeCompare(b.title);
  },
};

const DOCUMENT_QUERY_FIELDS: readonly ((d: DocumentSummary) => string)[] = [
  (d) => d.title,
  (d) => d.previewLine ?? "",
  (d) => TYPE_LABEL_FOR_SEARCH[d.type] ?? d.type,
];

export function FilesTab(props: FilesTabProps): ReactNode {
  const q = props.query.trim();
  const filtered = applyQueryFilter(
    props.documents,
    q,
    DOCUMENT_QUERY_FIELDS,
  );
  const sorted = applySort(
    filtered,
    props.sort,
    DOCUMENT_COMPARATORS,
    DEFAULT_SORT,
  );

  const countLabel = formatFilteredCount({
    shown: sorted.length,
    total: props.documents.length,
    noun: "file",
  });

  const hrefFor = (docId: string): string => {
    const params = new URLSearchParams();
    params.set("tab", "files");
    appendFilterParams(params, {
      query: props.query,
      sort: props.sort,
      defaultSort: DEFAULT_SORT,
    });
    params.set("doc", docId);
    return `/matters/${props.matterId}?${params.toString()}`;
  };

  return (
    <section data-component="files-tab" className={styles.tab}>
      <header className={styles.header}>
        <h2 className={styles.title}>All documents</h2>
        <Text role="meta" as="span">
          {countLabel}
        </Text>
      </header>
      {props.composeNoticeWorkflowId !== undefined && (
        <form
          action={composeMeetingNoticeAction}
          style={{ marginBottom: 12 }}
        >
          <input
            type="hidden"
            name="workflowId"
            value={props.composeNoticeWorkflowId}
          />
          <Button
            type="submit"
            variant="primary"
            data-act="meeting-notice.create"
          >
            Compose meeting notice
          </Button>
        </form>
      )}
      <div className={styles.list}>
        <FilterBar
          searchPlaceholder="Search documents by title or type…"
          sortOptions={SORT_OPTIONS}
          defaultSort={DEFAULT_SORT}
        />
        {sorted.length === 0 ? (
          <EmptyState>
            No documents match{q.length > 0 ? ` "${props.query.trim()}"` : ""}.
          </EmptyState>
        ) : (
          sorted.map((doc) => (
            <DocumentRow
              key={doc.id}
              document={doc}
              href={hrefFor(doc.id)}
              selected={doc.id === props.selectedDocId}
            />
          ))
        )}
      </div>
    </section>
  );
}

