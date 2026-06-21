"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/tables/DataTable";
import type { PersonListRow } from "@/db/queries/lists";

const columns: ColumnDef<PersonListRow>[] = [
  {
    accessorKey: "displayName",
    header: "Name",
    cell: (info) => (
      <Link
        href={`/people/${info.row.original.id}`}
        className="font-medium underline-offset-2 hover:underline"
      >
        {info.getValue<string>()}
      </Link>
    ),
  },
  {
    accessorKey: "primaryRole",
    header: "Role",
    cell: (info) =>
      (info.getValue<string | null>() ?? "guardian").replace(/_/g, " "),
  },
  {
    accessorKey: "primaryScopeName",
    header: "Scope",
    cell: (info) => info.getValue<string | null>() ?? "—",
  },
  { accessorKey: "email", header: "Email" },
];

export function PeopleTable({ rows }: { rows: PersonListRow[] }) {
  return (
    <DataTable
      data={rows}
      columns={columns}
      filterPlaceholder="Filter people…"
    />
  );
}
