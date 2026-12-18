import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FreshnessBadge } from "@/components/freshness-badge";
import { getUser } from "@/lib/auth";
import { getSiteForViewer, listMySites } from "@/lib/sites";
import { DateRangePicker } from "./date-range-picker";
import { SiteSwitcher } from "./site-switcher";

const barClass = "sticky top-0 z-30 flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b bg-background/85 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/70 lg:px-8";

/** Site switcher · demo flag · freshness · date range. Awaits params and cookies, so it renders inside <Suspense>. */
export async function SiteTopBar({ params }: { params: Promise<{ siteId: string }> }) {
  const { siteId } = await params;
  const [site, mySites, user] = await Promise.all([getSiteForViewer(siteId), listMySites(), getUser()]);
  if (!site) notFound();

  // The switcher lists the viewer's own sites, plus the demo while they're looking at it.
  const options = [...(site.isDemo ? [site] : []), ...mySites].map(({ id, name, domain }) => ({ id, name, domain }));

  return (
    <header className={barClass}>
      <div className="flex min-w-0 items-center gap-2">
        <SiteSwitcher sites={options} currentId={site.id} />
        {site.isDemo && <Badge variant="primary">Demo data</Badge>}
      </div>
      <div className="flex items-center gap-2">
        <FreshnessBadge latestDataDate={site.latestDataDate} lastSyncedAt={site.lastSyncedAt} />
        <DateRangePicker latestDataDate={site.latestDataDate} />
        {site.isDemo && !user && (
          <Button size="sm" asChild>
            <Link href="/signup">Start free</Link>
          </Button>
        )}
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
