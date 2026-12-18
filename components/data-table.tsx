"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  /** Rendered cell; defaults to the raw value of row[key]. */
  cell?: (row: T) => React.ReactNode;
  /** Value used for sorting; enables sorting on the column. */
  sortValue?: (row: T) => number | string | null;
  align?: "left" | "right";
  /** Hide on narrow screens. */
  hideOnMobile?: boolean;
  className?: string;
};

export type SortState = { key: string; dir: "asc" | "desc" };

export type DataTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  /** Accessible table name. */
  caption: string;
  initialSort?: SortState;
  empty?: React.ReactNode;
  className?: string;
};

/** Sortable, accessible table. Client-side sorting for now; server paging arrives with real keyword data. */
export function DataTable<T>({ columns, rows, rowKey, caption, initialSort, empty, className }: DataTableProps<T>) {
  const [sort, setSort] = React.useState<SortState | undefined>(initialSort);

  const sorted = React.useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key);
    if (!sort || !col?.sortValue) return rows;
    const get = col.sortValue;
    return [...rows].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1; // nulls last in both directions
      if (vb == null) return -1;
      const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb));
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [rows, columns, sort]);

  function toggle(key: string) {
    setSort((s) => (s?.key === key ? { key, dir: s.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" }));
  }

  return (
    <Table className={className}>
      <caption className="sr-only">{caption}</caption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {columns.map((col) => {
            const active = sort?.key === col.key;
            const Icon = !active ? ChevronsUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
            return (
              <TableHead
                key={col.key}
                aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                className={cn(col.align === "right" && "text-right", col.hideOnMobile && "hidden md:table-cell", col.className)}
              >
                {col.sortValue ? (
                  <button
                    type="button"
                    onClick={() => toggle(col.key)}
                    className={cn(
                      "-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                      active && "text-foreground",
                      col.align === "right" && "flex-row-reverse",
                    )}
                  >
                    {col.header}
                    <Icon className={cn("size-3.5", !active && "opacity-40")} aria-hidden />
                  </button>
                ) : (
                  col.header
                )}
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.length === 0 ? (
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={columns.length} className="py-10 text-center text-muted-foreground">
              {empty ?? "Nothing to show yet."}
            </TableCell>
          </TableRow>
        ) : (
          sorted.map((row) => (
            <TableRow key={rowKey(row)}>
              {columns.map((col) => (
                <TableCell
                  key={col.key}
                  className={cn(col.align === "right" && "text-right", col.hideOnMobile && "hidden md:table-cell", col.className)}
                >
                  {col.cell ? col.cell(row) : String((row as Record<string, unknown>)[col.key] ?? "")}
                </TableCell>
              ))}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}
