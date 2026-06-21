import { cn } from "@/lib/utils";

export interface EvidenceTableColumn<Row> {
  key: string;
  header: string;
  render: (row: Row) => React.ReactNode;
  className?: string;
}

export interface EvidenceTableProps<Row> {
  caption?: string;
  columns: Array<EvidenceTableColumn<Row>>;
  rows: Row[];
  getRowKey: (row: Row, index: number) => string;
  emptyLabel?: string;
  className?: string;
}

export function EvidenceTable<Row>({
  caption,
  columns,
  rows,
  getRowKey,
  emptyLabel = "No evidence rows.",
  className,
}: EvidenceTableProps<Row>) {
  return (
    <div
      data-evidence-table
      className={cn(
        "overflow-hidden rounded-lg border border-border-hairline bg-bg-surface",
        className,
      )}
    >
      <table className="w-full border-collapse text-left text-label">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead className="bg-bg-surface-muted text-fg-subtle">
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={cn("px-3 py-2 font-medium", column.className)}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-hairline">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-3 py-4 text-fg-muted">
                {emptyLabel}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr key={getRowKey(row, index)} className="align-top">
                {columns.map((column) => (
                  <td key={column.key} className={cn("px-3 py-2 text-fg-default", column.className)}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
