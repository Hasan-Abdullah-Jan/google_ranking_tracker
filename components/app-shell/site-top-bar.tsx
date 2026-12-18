import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { FreshnessBadge } from "@/components/freshness-badge";
import { getSite, listSites } from "@/lib/demo/data";
import { DateRangePicker } from "./date-range-picker";
import { SiteSwitcher } from "./site-switcher";

const barClass = "sticky top-0 z-30 flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b bg-background/85 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/70 lg:px-8";

/** Site switcher · demo flag · freshness · date range. Awaits params, so it renders inside <Suspense>. */
export async function SiteTopBar({ params }: { params: Promise<{ siteId: string }> }) {
  const { siteId } = await params;
  const site = getSite(siteId);
  if (!site) notFound();

  return (
    <header className={barClass}>
      <div className="flex min-w-0 items-center gap-2">
        <SiteSwitcher sites={listSites().map(({ id, name, domain }) => ({ id, name, domain }))} currentId={site.id} />
        {site.isDemo && <Badge variant="primary">Demo data</Badge>}
      </div>
      <div className="flex items-center gap-2">
        <FreshnessBadge latestDataDate={site.latestDataDate} lastSyncedAt={site.lastSyncedAt} />
        <DateRangePicker latestDataDate={site.latestDataDate} />
      </div>
    </header>
  );
}

export function SiteTopBarSkeleton() {
  return (
    <div className={barClass} aria-hidden>
      <div className="flex items-center gap-2">
        <Skeleton className="size-6" />
        <Skeleton className="h-8 w-32" />
      </div>
      <Skeleton className="h-8 w-56" />
    </div>
  );
}
