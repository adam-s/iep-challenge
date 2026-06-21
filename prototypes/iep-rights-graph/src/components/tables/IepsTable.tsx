"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/tables/DataTable";
import type { IepListRow } from "@/db/queries/lists";

const columns: ColumnDef<IepListRow>[] = [
  {
    accessorKey: "studentName",
    header: "Student",
    cell: (info) => (
      <Link
        href={`/ieps/${info.row.original.iepVersionId}`}
        className="font-medium underline-offset-2 hover:underline"
      >
        {info.getValue<string>()}
      </Link>
    ),
  },
  {
    accessorKey: "versionNumber",
    header: "Version",
    cell: (info) => `v${info.getValue<number>()}`,
  },
  {
    accessorKey: "effectiveAt",
    header: "Effective",
    cell: (info) => new Date(info.getValue<string>()).toLocaleDateString(),
  },
  {
    accessorKey: "approvalState",
    header: "State",
    cell: (info) => <Badge variant="secondary">{info.getValue<string>()}</Badge>,
  },
  {
    id: "notify",
    header: "",
    cell: (info) => (
      <Link
        href={`/ieps/${info.row.original.iepVersionId}/notify`}
        className="text-xs underline-offset-2 hover:underline"
      >
        recipients →
      </Link>
    ),
  },
];

export function IepsTable({ rows }: { rows: IepListRow[] }) {
  return (
    <DataTable
      data={rows}
      columns={columns}
      filterPlaceholder="Filter IEPs…"
    />
  );
}
