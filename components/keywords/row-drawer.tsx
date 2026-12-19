"use client";

import * as React from "react";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendChart } from "@/components/trend-chart";
import { Change } from "@/components/keywords/change";
import { formatNumber, formatPercent, formatPosition } from "@/lib/format";
import type { KeywordListRow } from "@/lib/keyword-types";
import type { KeywordTab } from "@/lib/keywords";
import type { DailyRow } from "@/lib/metrics";

/** The answer for one request; a different key means that request is still loading. */
type Loaded = { key: string; days: DailyRow[] | null };

/** Day-by-day chart for one query or page, in the selected range. Opened from a table row. */
export function RowDrawer({
  siteId,
  tab,
  row,
  viewParams,
  rangeLabel,
  comparisonLabel,
  onClose,
}: {
  siteId: string;
  tab: KeywordTab;
  row: KeywordListRow | null;
  /** range and compare, as in the page URL. */
  viewParams: string;
  rangeLabel: string;
  comparisonLabel: string;
  onClose: () => void;
}) {
  const [loaded, setLoaded] = React.useState<Loaded | null>(null);
  const url = React.useMemo(() => {
    if (!row) return null;
    const sp = new URLSearchParams(viewParams);
    sp.set("tab", tab);
    sp.set("id", row.id);
    return `/api/sites/${siteId}/keywords/daily?${sp}`;
  }, [siteId, tab, row, viewParams]);

  React.useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((body: { days: DailyRow[] }) => setLoaded({ key: url, days: body.days }))
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ key: url, days: null });
      });
    return () => controller.abort();
  }, [url]);
  const state = loaded?.key !== url ? "loading" : loaded.days ? "ready" : "error";

  const isPage = tab === "pages";

  return (
    <Sheet open={row !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" closeLabel="Close details" className="overflow-y-auto">
        {row && (
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            <div className="pr-8">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{isPage ? "Page" : "Search query"}</p>
              <SheetTitle className="mt-1 text-lg font-semibold tracking-tight break-words">{isPage ? displayUrl(row.label) : row.label}</SheetTitle>
              <SheetDescription className="mt-1 text-sm text-muted-foreground">
                {rangeLabel}, compared with the {comparisonLabel}.
              </SheetDescription>
              {(row.isBranded || row.isTracked) && (
                <div className="mt-2 flex gap-1.5">
                  {row.isTracked && <Badge variant="primary">Tracked</Badge>}
                  {row.isBranded && <Badge variant="outline">Brand</Badge>}
                </div>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Clicks" value={formatNumber(row.clicks)} change={<Change value={row.clicksChange} unit="clicks" />} />
              <Stat label="Impressions" value={formatNumber(row.impressions)} />
              <Stat label="CTR" value={row.ctr === null ? "—" : formatPercent(row.ctr)} />
              <Stat label="Position" value={row.position === null ? "—" : formatPosition(row.position)} change={<Change value={row.positionChange} unit="positions" />} />
            </dl>

            <div>
              {state === "loading" && <Skeleton className="h-[300px] w-full rounded-lg" />}
              {state === "error" && (
                <p role="alert" className="rounded-lg border px-3 py-6 text-center text-sm text-muted-foreground">
                  We couldn&apos;t load the daily numbers. Close this and try again.
                </p>
              )}
              {state === "ready" && loaded?.days && <TrendChart current={loaded.days} currentLabel={rangeLabel} height={220} />}
            </div>

            <div className="flex flex-wrap gap-2">
              {isPage ? (
                <Button variant="outline" size="sm" asChild>
                  <a href={row.label} target="_blank" rel="noopener noreferrer">
                    Open page <ExternalLink />
                  </a>
                </Button>
              ) : (
                <Button variant="outline" size="sm" asChild>
                  <a href={`https://www.google.com/search?q=${encodeURIComponent(row.label)}`} target="_blank" rel="noopener noreferrer">
                    See it on Google <ExternalLink />
                  </a>
                </Button>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Stat({ label, value, change }: { label: string; value: string; change?: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 flex items-baseline justify-between gap-2 text-base font-semibold tabular">
        {value}
        {change && <span className="text-xs font-normal">{change}</span>}
      </dd>
    </div>
  );
}

/** "https://www.example.com/tea/sencha" → "/tea/sencha"; the home page stays readable. */
export function displayUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = decodeURI(u.pathname + u.search);
    return path === "/" ? `${u.host}/` : path;
  } catch {
    return url;
  }
}
