"use client";

import { ArrowDown, ArrowUp, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/data-table";
import type { KeywordRow } from "@/lib/demo/data";
import { formatNumber, formatPercent, formatPosition } from "@/lib/format";
import { cn } from "@/lib/utils";

function Change({ value, unit }: { value: number | null; unit: "clicks" | "positions" }) {
  if (value == null || value === 0) return <span className="text-muted-foreground">—</span>;
  const up = value > 0;
  const Arrow = up ? ArrowUp : ArrowDown;
  const shown = unit === "positions" ? Math.abs(value).toFixed(1) : formatNumber(Math.abs(value));
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-medium", up ? "text-good" : "text-bad")}>
      <Arrow className="size-3.5" aria-hidden />
      {shown}
      <span className="sr-only">{unit === "positions" ? (up ? "positions up" : "positions down") : up ? "more clicks" : "fewer clicks"}</span>
    </span>
  );
}

const columns: Column<KeywordRow>[] = [
  {
    key: "query",
    header: "Search query",
    sortValue: (r) => r.query,
    className: "max-w-[11rem] sm:max-w-none",
    cell: (r) => (
      <span className="flex min-w-0 items-center gap-2">
        <Star
          className={cn("size-3.5 shrink-0", r.isTracked ? "fill-warning text-warning" : "text-muted-foreground/40")}
          aria-label={r.isTracked ? "Tracked" : undefined}
          aria-hidden={!r.isTracked}
        />
        <span className="truncate font-medium">{r.query}</span>
        {r.isBranded && <Badge variant="outline" className="hidden sm:inline-flex">Brand</Badge>}
      </span>
    ),
  },
  { key: "clicks", header: "Clicks", align: "right", sortValue: (r) => r.clicks, cell: (r) => formatNumber(r.clicks) },
  { key: "impressions", header: "Impressions", align: "right", hideOnMobile: true, sortValue: (r) => r.impressions, cell: (r) => formatNumber(r.impressions) },
  { key: "ctr", header: "CTR", align: "right", hideOnMobile: true, sortValue: (r) => r.ctr, cell: (r) => formatPercent(r.ctr) },
  { key: "position", header: "Position", align: "right", sortValue: (r) => r.position, cell: (r) => formatPosition(r.position) },
  { key: "positionChange", header: "Moved", align: "right", hideOnMobile: true, sortValue: (r) => r.positionChange, cell: (r) => <Change value={r.positionChange} unit="positions" /> },
  { key: "clicksChange", header: "Δ Clicks", align: "right", hideOnMobile: true, sortValue: (r) => r.clicksChange, cell: (r) => <Change value={r.clicksChange} unit="clicks" /> },
];

export function KeywordsTable({ rows }: { rows: KeywordRow[] }) {
  return (
    <DataTable
      caption="Search queries with clicks, impressions, CTR, position and change vs previous period"
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      initialSort={{ key: "clicks", dir: "desc" }}
      empty="No searches yet. Google needs a few days of data."
    />
  );
}
