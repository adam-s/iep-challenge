"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/tables/DataTable";
import type { StudentListRow } from "@/db/queries/lists";

const columns: ColumnDef<StudentListRow>[] = [
  {
    accessorKey: "legalName",
    header: "Name",
    cell: (info) => (
      <Link
        href={`/students/${info.row.original.id}`}
        className="font-medium underline-offset-2 hover:underline"
      >
        {info.getValue<string>()}
      </Link>
    ),
  },
  { accessorKey: "gradeLevel", header: "Grade" },
  { accessorKey: "schoolName", header: "School" },
  {
    accessorKey: "caseManagerName",
    header: "Case manager",
    cell: (info) => info.getValue<string>() ?? "—",
  },
  {
    accessorKey: "activeIepVersionId",
    header: "Active IEP",
    cell: (info) => {
      const id = info.getValue<string | null>();
      return id ? (
        <Link
          href={`/ieps/${id}`}
          className="text-sm underline-offset-2 hover:underline"
        >
          <Badge variant="secondary">view</Badge>
        </Link>
      ) : (
        <span className="text-xs text-muted-foreground">none</span>
      );
    },
  },
];

export function StudentsTable({ rows }: { rows: StudentListRow[] }) {
  return (
    <DataTable
      data={rows}
      columns={columns}
      filterPlaceholder="Filter students…"
      emptyState="No students visible to this persona."
    />
  );
}
