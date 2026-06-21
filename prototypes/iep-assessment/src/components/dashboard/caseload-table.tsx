"use client";

// TanStack-Table-driven caseload list. Sortable per column, filterable by
// eligibility + EB. Row click navigates to the student detail page.

import * as React from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Minus,
  Pencil,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ELIGIBILITY_LABELS,
  type EligibilityValue,
} from "@/components/dashboard/eligibility-picker";
import type { CaseloadRow } from "@/lib/queries/caseload";
import { formatRelative } from "@/lib/format-relative";

// Re-exported so callers can pull the canonical row shape from a single
// import path alongside the table component.
export type { CaseloadRow };

const TREND_GLYPH: Record<CaseloadRow["trend7"], React.ReactNode> = {
  up: <TrendingUp className="size-4 text-green-600 dark:text-green-400" />,
  flat: <Minus className="size-4 text-muted-foreground" />,
  down: <TrendingDown className="size-4 text-amber-600 dark:text-amber-400" />,
};

export function CaseloadTable({ rows }: { rows: CaseloadRow[] }) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = React.useState("");
  const [eligibilityFilter, setEligibilityFilter] = React.useState<string>("");
  const [ebFilter, setEbFilter] = React.useState<"all" | "yes" | "no">("all");

  const filtered = React.useMemo(() => {
    return rows.filter((r) => {
      if (
        eligibilityFilter &&
        !r.eligibilityCategories.includes(eligibilityFilter as EligibilityValue)
      ) {
        return false;
      }
      if (ebFilter === "yes" && !r.isEmergentBilingual) return false;
      if (ebFilter === "no" && r.isEmergentBilingual) return false;
      return true;
    });
  }, [rows, eligibilityFilter, ebFilter]);

  const columns = React.useMemo<ColumnDef<CaseloadRow>[]>(
    () => [
      {
        accessorKey: "legalName",
        header: ({ column }) => (
          <SortHeader column={column}>Student</SortHeader>
        ),
        cell: ({ row }) => (
          <Link
            href={`/students/${row.original.id}`}
            className="font-medium hover:underline"
          >
            {row.original.preferredName || row.original.legalName}
          </Link>
        ),
      },
      {
        accessorKey: "gradeLevel",
        header: ({ column }) => <SortHeader column={column}>Grade</SortHeader>,
        cell: ({ row }) => row.original.gradeLevel ?? "—",
      },
      {
        accessorKey: "eligibilityCategories",
        header: "Eligibility",
        cell: ({ row }) => {
          const cats = row.original.eligibilityCategories;
          if (cats.length === 0) {
            return <span className="text-xs text-muted-foreground">unset</span>;
          }
          return (
            <div className="flex flex-wrap gap-1">
              {cats.map((c) => (
                <Badge key={c} variant="outline" className="font-normal">
                  {ELIGIBILITY_LABELS[c]}
                </Badge>
              ))}
            </div>
          );
        },
      },
      {
        accessorKey: "isEmergentBilingual",
        header: "EB",
        cell: ({ row }) =>
          row.original.isEmergentBilingual ? (
            <Badge variant="outline">EB</Badge>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        accessorKey: "activeGoalCount",
        header: ({ column }) => <SortHeader column={column}>Goals</SortHeader>,
        cell: ({ row }) => row.original.activeGoalCount,
      },
      {
        accessorKey: "lastLoggedAt",
        header: ({ column }) => (
          <SortHeader column={column}>Last logged</SortHeader>
        ),
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {formatRelative(row.original.lastLoggedAt)}
          </span>
        ),
        sortingFn: (a, b) => {
          const av = a.original.lastLoggedAt
            ? Date.parse(a.original.lastLoggedAt)
            : 0;
          const bv = b.original.lastLoggedAt
            ? Date.parse(b.original.lastLoggedAt)
            : 0;
          return av - bv;
        },
      },
      {
        accessorKey: "trend7",
        header: "Trend",
        cell: ({ row }) => (
          <span className="flex items-center gap-1.5">
            {TREND_GLYPH[row.original.trend7]}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button
              size="icon-xs"
              variant="ghost"
              nativeButton={false}
              render={
                <Link
                  href={`/students/${row.original.id}`}
                  aria-label={`Edit ${row.original.preferredName || row.original.legalName}`}
                />
              }
            >
              <Pencil className="size-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    globalFilterFn: (row, _columnId, filterValue) => {
      const v = String(filterValue ?? "").toLowerCase();
      if (!v) return true;
      const r = row.original;
      const haystack = [r.legalName, r.preferredName ?? "", r.gradeLevel ?? ""]
        .join(" ")
        .toLowerCase();
      return haystack.includes(v);
    },
  });

  const eligibilityOptions = React.useMemo(() => {
    const present = new Set<EligibilityValue>();
    for (const r of rows) for (const c of r.eligibilityCategories) present.add(c);
    return Array.from(present);
  }, [rows]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground" htmlFor="caseload-q">
            Search
          </label>
          <Input
            id="caseload-q"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="name or grade"
            className="w-56"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label
            className="text-xs text-muted-foreground"
            htmlFor="caseload-eligibility"
          >
            Eligibility
          </label>
          <Select
            value={eligibilityFilter}
            onValueChange={(v) =>
              setEligibilityFilter(!v || v === "__all__" ? "" : v)
            }
          >
            <SelectTrigger id="caseload-eligibility" className="w-64">
              <SelectValue placeholder="All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All</SelectItem>
              {eligibilityOptions.map((v) => (
                <SelectItem key={v} value={v}>
                  {ELIGIBILITY_LABELS[v]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground" htmlFor="caseload-eb">
            EB
          </label>
          <Select
            value={ebFilter}
            onValueChange={(v) => setEbFilter(v as typeof ebFilter)}
          >
            <SelectTrigger id="caseload-eb" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="yes">EB only</SelectItem>
              <SelectItem value="no">Non-EB</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="rounded-lg border border-border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => (
                  <TableHead key={h.id}>
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center text-sm text-muted-foreground"
                >
                  No students match the current filters.
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function SortHeader({
  column,
  children,
}: {
  column: { getIsSorted: () => false | "asc" | "desc"; toggleSorting: () => void };
  children: React.ReactNode;
}) {
  const sorted = column.getIsSorted();
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => column.toggleSorting()}
      className="-ml-2"
    >
      <span>{children}</span>
      {sorted === "asc" ? (
        <ArrowUp className="ml-1 size-3" />
      ) : sorted === "desc" ? (
        <ArrowDown className="ml-1 size-3" />
      ) : (
        <ArrowUpDown className="ml-1 size-3 opacity-50" />
      )}
    </Button>
  );
}
