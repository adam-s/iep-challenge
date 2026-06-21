import Link from "next/link";
import type { ReactNode } from "react";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  width?: string;
  align?: "left" | "right";
};

export function DataTable<T>({
  columns,
  rows,
  rowHref,
  empty,
}: {
  columns: Column<T>[];
  rows: T[];
  rowHref?: (row: T) => string;
  empty?: ReactNode;
}) {
  if (rows.length === 0) {
    return (
      <div
        className="rounded-lg border bg-white px-6 py-12 text-center text-sm"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        {empty ?? "No records yet."}
      </div>
    );
  }
  return (
    <div
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <table className="w-full text-sm">
        <thead>
          <tr style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
            {columns.map((c) => (
              <th
                key={c.key}
                className="px-5 py-2.5 text-left text-[11px] font-medium uppercase tracking-[0.08em]"
                style={{
                  color: "var(--shell-muted)",
                  width: c.width,
                  textAlign: c.align ?? "left",
                }}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const href = rowHref?.(row);
            return (
              <tr
                key={i}
                className="hover:bg-[#f8f8fb]"
                style={{
                  borderTop:
                    i === 0 ? undefined : "1px solid var(--shell-hairline)",
                }}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className="p-0 align-middle"
                    style={{
                      width: c.width,
                      textAlign: c.align ?? "left",
                    }}
                  >
                    {href ? (
                      <Link
                        href={href}
                        className="block px-5 py-3"
                        style={{ color: "var(--shell-ink)" }}
                      >
                        {c.cell(row)}
                      </Link>
                    ) : (
                      <span
                        className="block px-5 py-3"
                        style={{ color: "var(--shell-ink)" }}
                      >
                        {c.cell(row)}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
