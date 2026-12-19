import { RefreshCw } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { SyncProgress } from "@/components/sync-progress";
import { Card } from "@/components/ui/card";
import { addDays, daysBetween, formatDate } from "@/lib/dates";
import { devToolsEnabled } from "@/lib/dev";
import { formatNumber } from "@/lib/format";
import type { Site } from "@/lib/site-types";
import { createClient } from "@/lib/supabase/server";
import { getSyncStatus } from "@/lib/sync-status";

/**
 * A real site's state on pages that don't read its data yet: live import progress, then a first look at the
 * imported numbers. (Keywords and Opportunities replace it in Prompts 6 and 8.)
 */
export async function SiteSync({ site }: { site: Site }) {
  const status = await getSyncStatus(site.id);
  if (!status) return null;

  const progress =
    status.total > 0 && (status.active > 0 || status.failed > 0 || !status.latestDataDate) ? (
      <SyncProgress key={JSON.stringify(status)} siteId={site.id} initial={status} devTools={devToolsEnabled()} />
    ) : null;

  if (!status.latestDataDate) {
    return (
      progress ?? (
        <EmptyState
          icon={RefreshCw}
          title="Waiting for Google data"
          description={<>Search Console hasn&apos;t reported any searches for {site.domain} yet. New sites usually appear within a few days.</>}
        />
      )
    );
  }

  const latest = status.latestDataDate;
  const supabase = await createClient();
  const [{ data: overview }, { data: earliest }, { count: keywordCount }] = await Promise.all([
    supabase.rpc("get_overview", { p_website: site.id, p_start: addDays(latest, -27), p_end: latest }).maybeSingle(),
    supabase.from("search_performance").select("date").eq("website_id", site.id).order("date").limit(1).maybeSingle(),
    supabase.from("keywords").select("id", { count: "exact", head: true }).eq("website_id", site.id),
  ]);
  const days = earliest ? daysBetween(earliest.date, latest) + 1 : 0;

  return (
    <div className="flex flex-col gap-4">
      {progress}
      <Card className="p-5 sm:p-6">
        <h2 className="font-semibold tracking-tight">Your Google data is in</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Google data through {formatDate(latest, { withYear: true })}. This page fills in with the next update; the Overview already
          shows your numbers.
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Clicks, last 28 days" value={formatNumber(Number(overview?.clicks ?? 0))} />
          <Stat label="Impressions, last 28 days" value={formatNumber(Number(overview?.impressions ?? 0))} />
          <Stat label="Days of history" value={formatNumber(days, { compact: false })} />
          <Stat label="Searches found" value={formatNumber(keywordCount ?? 0, { compact: false })} />
        </dl>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular">{value}</dd>
    </div>
  );
}

/** Above a live dashboard: import progress while older months are still arriving, or a failed import. */
export async function SyncBanner({ site }: { site: Site }) {
  if (site.isDemo) return null;
  const status = await getSyncStatus(site.id);
  if (!status || (status.active === 0 && status.failed === 0)) return null;
  return (
    <div className="mb-4 lg:mb-6">
      <SyncProgress key={JSON.stringify(status)} siteId={site.id} initial={status} devTools={devToolsEnabled()} />
    </div>
  );
}
