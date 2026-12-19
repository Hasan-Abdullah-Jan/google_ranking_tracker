"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Download, Search, Star, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Change } from "@/components/keywords/change";
import { RowDrawer, displayUrl } from "@/components/keywords/row-drawer";
import { Sparkline } from "@/components/keywords/sparkline";
import { StarButton } from "@/components/keywords/star-button";
import { formatNumber, formatPercent, formatPosition } from "@/lib/format";
import type { KeywordListRow } from "@/lib/keyword-types";
import {
  BRAND_FILTERS,
  DEFAULT_PARAMS,
  PAGE_SIZE,
  POSITION_BUCKETS,
  keywordHref,
  sortParams,
  type KeywordParams,
  type KeywordTab,
  type SortKey,
} from "@/lib/keywords";
import { cn } from "@/lib/utils";

export type KeywordsViewProps = {
  siteId: string;
  demo: boolean;
  params: KeywordParams;
  rows: KeywordListRow[];
  total: number;
  usage: { used: number; limit: number | null };
  rangeLabel: string;
  comparisonLabel: string;
  sparkDays: number;
};

type Column = { key: SortKey; header: string; srHeader?: string; className?: string };

const COLUMNS: Column[] = [
  { key: "clicks", header: "Clicks" },
  { key: "impressions", header: "Impressions", className: "hidden md:table-cell" },
  { key: "ctr", header: "CTR", className: "hidden md:table-cell" },
  { key: "position", header: "Position" },
  { key: "clicks_change", header: "Δ Clicks", srHeader: "Change in clicks", className: "hidden lg:table-cell" },
  { key: "position_change", header: "Moved", srHeader: "Positions moved up", className: "hidden lg:table-cell" },
];

/**
 * The Keywords table. The server does the filtering, sorting and paging; this component turns clicks into URL
 * changes and shows the new state immediately (useOptimistic) while the server renders it.
 */
export function KeywordsView(props: KeywordsViewProps) {
  const { siteId, demo, rows, total, usage, rangeLabel, comparisonLabel, sparkDays } = props;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [params, setParams] = React.useOptimistic(props.params);
  const [pending, startTransition] = React.useTransition();
  const [notice, setNotice] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<KeywordListRow | null>(null);
  const queries = params.tab === "queries";

  const navigate = React.useCallback(
    (next: KeywordParams) => {
      setNotice(null);
      startTransition(() => {
        setParams(next);
        router.push(keywordHref(pathname, searchParams.toString(), next), { scroll: false });
      });
    },
    [pathname, router, searchParams, setParams],
  );

  // Search as you type, after a pause.
  const [search, setSearch] = React.useState(props.params.q ?? "");
  React.useEffect(() => {
    const q = search.trim().replace(/\s+/g, " ") || null;
    if (q === params.q) return;
    const t = setTimeout(() => navigate({ ...params, q, page: 1 }), 300);
    return () => clearTimeout(t);
  }, [search, params, navigate]);

  const viewParams = React.useMemo(() => {
    const sp = new URLSearchParams();
    for (const key of ["range", "compare"]) {
      const v = searchParams.get(key);
      if (v) sp.set(key, v);
    }
    return sp.toString();
  }, [searchParams]);
  // Same view, every page: keywordHref("") gives just the query string.
  const exportHref = `/api/sites/${siteId}/keywords/export${keywordHref("", searchParams.toString(), { ...params, page: 1 })}`;

  const filtered = params.q !== null || params.tracked || params.brand !== "all" || params.pos !== null;
  const from = total === 0 ? 0 : (params.page - 1) * PAGE_SIZE + 1;
  const to = Math.min(params.page * PAGE_SIZE, total);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function setTab(tab: KeywordTab) {
    if (tab === params.tab) return;
    setSearch("");
    setOpen(null);
    navigate({ ...DEFAULT_PARAMS, tab });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Show" className="inline-flex rounded-lg bg-muted p-0.5">
          {(["queries", "pages"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={params.tab === tab}
              aria-controls="keywords-panel"
              onClick={() => setTab(tab)}
              className={cn(
                "rounded-md px-3 py-1 text-[13px] font-medium text-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                params.tab === tab && "bg-card text-foreground shadow-sm",
              )}
            >
              {tab === "queries" ? "Queries" : "Pages"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {queries && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground" data-testid="tracked-usage">
              <Star className="size-3.5 fill-warning text-warning" aria-hidden />
              {usage.limit === null ? `${formatNumber(usage.used)} tracked` : `${formatNumber(usage.used)} of ${formatNumber(usage.limit)} tracked`}
            </p>
          )}
          <Button variant="outline" size="sm" asChild>
            <a href={exportHref} download>
              <Download /> Export CSV
            </a>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 basis-56 sm:max-w-xs">
          <span className="sr-only">{queries ? "Search queries" : "Search pages"}</span>
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={queries ? "Search queries" : "Search pages"}
            maxLength={100}
            className="h-9 w-full rounded-md border border-input bg-card pr-3 pl-8 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          />
        </label>
        {queries && (
          <>
            <Button
              variant="outline"
              size="sm"
              aria-pressed={params.tracked}
              onClick={() => navigate({ ...params, tracked: !params.tracked, page: 1 })}
              className={cn(params.tracked && "border-primary bg-primary-soft text-primary-soft-foreground hover:bg-primary-soft/80")}
            >
              <Star className={cn(params.tracked && "fill-current")} /> Tracked
            </Button>
            <Select
              label="Brand"
              value={params.brand}
              options={BRAND_FILTERS.map((b) => ({ value: b.id, label: b.label }))}
              onChange={(brand) => navigate({ ...params, brand: brand as KeywordParams["brand"], page: 1 })}
            />
          </>
        )}
        <Select
          label="Position"
          value={params.pos ?? ""}
          options={[{ value: "", label: "Any position" }, ...POSITION_BUCKETS.map((b) => ({ value: b.id, label: `Position ${b.label}` }))]}
          onChange={(pos) => navigate({ ...params, pos: (pos || null) as KeywordParams["pos"], page: 1 })}
        />
        {filtered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              navigate({ ...DEFAULT_PARAMS, tab: params.tab, sort: params.sort, dir: params.dir });
            }}
          >
            <X /> Clear filters
          </Button>
        )}
      </div>

      <div role="status" aria-live="polite" className={cn(!notice && "sr-only")}>
        {notice && (
          <p className="flex items-start justify-between gap-3 rounded-lg border border-bad/30 bg-bad-soft px-3 py-2 text-sm text-bad">
            {notice}
            <button type="button" onClick={() => setNotice(null)} className="shrink-0 rounded p-0.5 hover:bg-bad/10" aria-label="Dismiss">
              <X className="size-4" />
            </button>
          </p>
        )}
      </div>

      <Card id="keywords-panel" role="tabpanel" className="overflow-hidden py-1" aria-busy={pending}>
        <div className={cn("transition-opacity", pending && "opacity-60")}>
          <Table>
            <caption className="sr-only">
              {queries ? "Search queries" : "Pages"}, {rangeLabel.toLowerCase()}, with changes vs the {comparisonLabel}. Sorted by{" "}
              {params.sort === "label" ? (queries ? "query" : "page") : params.sort.replace("_", " ")}.
            </caption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {queries && (
                  <TableHead className="w-8 pr-0">
                    <span className="sr-only">Tracked</span>
                  </TableHead>
                )}
                <SortHead column={{ key: "label", header: queries ? "Search query" : "Page" }} params={params} onSort={(k) => navigate(sortParams(params, k))} align="left" />
                {COLUMNS.map((c) => (
                  <SortHead key={c.key} column={c} params={params} onSort={(k) => navigate(sortParams(params, k))} />
                ))}
                <TableHead className="hidden text-right xl:table-cell">
                  <span aria-hidden>{sparkDays} days</span>
                  <span className="sr-only">Clicks over the last {sparkDays} days</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={queries ? 9 : 8} className="py-12 text-center text-muted-foreground">
                    {filtered ? "Nothing matches these filters." : queries ? "No searches in this date range yet." : "No pages had impressions in this date range."}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.id}>
                    {queries && (
                      <TableCell className="w-8 pr-0">
                        <StarButton siteId={siteId} keywordId={r.id} query={r.label} tracked={Boolean(r.isTracked)} demo={demo} onError={setNotice} />
                      </TableCell>
                    )}
                    <TableCell className="max-w-[10rem] sm:max-w-[18rem] lg:max-w-[24rem]">
                      <span className="flex min-w-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setOpen(r)}
                          title={r.label}
                          className="min-w-0 truncate rounded text-left font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {queries ? r.label : displayUrl(r.label)}
                        </button>
                        {r.isBranded && <Badge variant="outline" className="hidden sm:inline-flex">Brand</Badge>}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular">{formatNumber(r.clicks)}</TableCell>
                    <TableCell className="hidden text-right tabular md:table-cell">{formatNumber(r.impressions)}</TableCell>
                    <TableCell className="hidden text-right tabular md:table-cell">{r.ctr === null ? "—" : formatPercent(r.ctr)}</TableCell>
                    <TableCell className="text-right tabular">{r.position === null ? "—" : formatPosition(r.position)}</TableCell>
                    <TableCell className="hidden text-right tabular lg:table-cell">
                      <Change value={r.clicksChange} unit="clicks" />
                    </TableCell>
                    <TableCell className="hidden text-right tabular lg:table-cell">
                      <Change value={r.positionChange} unit="positions" />
                    </TableCell>
                    <TableCell className="hidden py-1 text-right xl:table-cell">
                      {r.spark && <Sparkline values={r.spark} label={`Clicks over the last ${sparkDays} days`} className="ml-auto" />}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2.5 text-sm sm:px-5">
          <p className="text-muted-foreground tabular" data-testid="row-count">
            {total === 0 ? "0 rows" : `${formatNumber(from, { compact: false })}–${formatNumber(to, { compact: false })} of ${formatNumber(total, { compact: false })}`}
          </p>
          {pages > 1 && (
            <nav aria-label="Pages" className="flex items-center gap-1">
              <Button variant="ghost" size="sm" disabled={params.page <= 1} onClick={() => navigate({ ...params, page: params.page - 1 })}>
                <ChevronLeft /> Previous
              </Button>
              <span className="px-1 text-muted-foreground tabular">
                {params.page} / {pages}
              </span>
              <Button variant="ghost" size="sm" disabled={params.page >= pages} onClick={() => navigate({ ...params, page: params.page + 1 })}>
                Next <ChevronRight />
              </Button>
            </nav>
          )}
        </div>
      </Card>
      <p className="text-xs text-muted-foreground">
        {queries
          ? "Google hides very rare searches for privacy, so these rows add up to less than your site total. Click a query for its day-by-day chart."
          : "Click a page for its day-by-day chart."}
      </p>

      <RowDrawer
        siteId={siteId}
        tab={params.tab}
        row={open}
        viewParams={viewParams}
        rangeLabel={rangeLabel}
        comparisonLabel={comparisonLabel}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}

function SortHead({
  column,
  params,
  onSort,
  align = "right",
}: {
  column: Column;
  params: KeywordParams;
  onSort: (key: SortKey) => void;
  align?: "left" | "right";
}) {
  const active = params.sort === column.key;
  const Icon = !active ? ChevronsUpDown : params.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead
      aria-sort={active ? (params.dir === "asc" ? "ascending" : "descending") : undefined}
      className={cn(align === "right" && "text-right", column.className)}
    >
      <button
        type="button"
        onClick={() => onSort(column.key)}
        className={cn(
          "-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          active && "text-foreground",
          align === "right" && "flex-row-reverse",
        )}
      >
        <span aria-hidden={column.srHeader ? true : undefined}>{column.header}</span>
        {column.srHeader && <span className="sr-only">{column.srHeader}</span>}
        <Icon className={cn("size-3.5", !active && "opacity-40")} aria-hidden />
      </button>
    </TableHead>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 appearance-none rounded-md border border-input bg-card pr-8 pl-3 text-[13px] font-medium shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
    </label>
  );
}
