import { Suspense } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, Info, Lightbulb } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ComparisonToggle, ComparisonToggleSkeleton } from "@/components/comparison-toggle";
import { KpiCard, KpiCardSkeleton } from "@/components/kpi-card";
import { OpportunityCard } from "@/components/opportunity-card";
import { PageContainer, PageHeader } from "@/components/page-header";
import { SiteSync, SyncBanner } from "@/components/site-sync";
import { TrendChart } from "@/components/trend-chart";
import { formatDate, resolveComparison } from "@/lib/dates";
import { getOpportunities } from "@/lib/demo/data";
import { formatNumber } from "@/lib/format";
import { getDaily, getDataStart, getMovers, getTotals, type Mover } from "@/lib/site-data";
import { loadSitePage } from "@/lib/site-page";

export const metadata = { title: "Overview" };

/** Plain-English tooltips (blueprint §10: every metric has one). */
const HELP = {
  clicks: "How many times someone clicked through to your site from Google search.",
  impressions: "How many times your site appeared in someone's Google results, even if they didn't scroll to it.",
  ctr: "Click-through rate: the share of impressions that turned into clicks.",
  position:
    "Average position: where you usually appear. 1–10 = page one, and lower is better. It's Google's average of your top spot each time you were shown, not a fixed rank.",
};

export default function OverviewPage(props: PageProps<"/sites/[siteId]/overview">) {
  return (
    <PageContainer>
      <Suspense fallback={<OverviewSkeleton />}>
        <Overview {...props} />
      </Suspense>
    </PageContainer>
  );
}

async function Overview(props: PageProps<"/sites/[siteId]/overview">) {
  const page = await loadSitePage(props, { live: true });
  if (!page.ready) {
    return (
      <>
        <PageHeader title="Overview" description={`How ${page.site.domain} performs on Google search.`} />
        <SiteSync site={page.site} />
      </>
    );
  }

  const { site, range, preset } = page;
  const comparison = resolveComparison(range, page.comparison);
  const [currentRows, previousRows, totals, previousTotals, dataStart, movers] = await Promise.all([
    getDaily(site, range.start, range.end),
    getDaily(site, comparison.start, comparison.end),
    getTotals(site, range.start, range.end),
    getTotals(site, comparison.start, comparison.end),
    getDataStart(site),
    getMovers(site, range, comparison),
  ]);
  // Only compare against a fully covered period: a partial one would show a fake jump.
  const comparable = dataStart !== null && dataStart <= comparison.start;
  // Days before the first imported day aren't zero-traffic days; leave them off the chart.
  const current = dataStart ? currentRows.filter((r) => r.date >= dataStart) : currentRows;
  const previous = comparable ? previousRows : [];
  const prev = comparable ? previousTotals : null;
  const base = `/sites/${site.id}`;

  return (
    <>
      <PageHeader
        title="Overview"
        description={
          <>
            How {site.domain} performs on Google search: {formatDate(range.start)} – {formatDate(range.end, { withYear: true })}, compared with
            the {comparison.label}.
          </>
        }
        actions={
          <Suspense fallback={<ComparisonToggleSkeleton />}>
            <ComparisonToggle rangeDays={range.days} />
          </Suspense>
        }
      />

      <SyncBanner site={site} />

      {!comparable && (
        <p className="mb-4 flex items-start gap-2 rounded-lg border bg-card px-3 py-2 text-sm text-muted-foreground" role="note">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {dataStart
            ? `Your data starts ${formatDate(dataStart, { withYear: true })}, so there's no complete ${comparison.label} to compare with yet.`
            : "No data to compare with yet."}
        </p>
      )}

      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <KpiCard label="Clicks" value={totals.clicks} previous={prev ? prev.clicks : undefined} help={HELP.clicks} periodLabel={comparison.label} />
        <KpiCard label="Impressions" value={totals.impressions} previous={prev ? prev.impressions : undefined} help={HELP.impressions} periodLabel={comparison.label} />
        <KpiCard label="CTR" value={totals.ctr} format="percent" previous={prev ? prev.ctr : undefined} help={HELP.ctr} periodLabel={comparison.label} />
        <KpiCard label="Avg. position" value={totals.position} format="position" previous={prev ? prev.position : undefined} help={HELP.position} periodLabel={comparison.label} />
      </section>

      <Card className="mt-4 lg:mt-6">
        <CardHeader>
          <div>
            <CardTitle>Performance</CardTitle>
            <CardDescription>Daily totals from Google Search Console. The newest days are dashed: Google is still counting them.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <TrendChart
            current={current}
            previous={previous}
            currentLabel={preset.label}
            previousLabel={previous.length ? comparison.label.charAt(0).toUpperCase() + comparison.label.slice(1) : undefined}
          />
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-5 lg:gap-6">
        <section aria-labelledby="opps-title" className="lg:col-span-3">
          {site.isDemo ? <DemoOpportunities base={base} /> : <OpportunitiesPending />}
        </section>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Biggest movers</CardTitle>
              <CardDescription>Searches with the largest change in clicks vs the {comparison.label}.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {!comparable ? (
              <p className="text-sm text-muted-foreground">Movers appear once there&apos;s a full {comparison.label} to compare with.</p>
            ) : movers.up.length + movers.down.length === 0 ? (
              <p className="text-sm text-muted-foreground">No search changed its clicks between the two periods.</p>
            ) : (
              <>
                <MoverList title="Gaining" rows={movers.up} />
                <MoverList title="Losing" rows={movers.down} />
              </>
            )}
            <Button variant="outline" size="sm" asChild className="self-start">
              <Link href={`${base}/keywords`}>
                All keywords <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function DemoOpportunities({ base }: { base: string }) {
  const all = getOpportunities();
  const totalImpact = all.reduce((sum, o) => sum + o.impactClicks, 0);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="opps-title" className="text-[15px] font-semibold tracking-tight">
            Do these next
          </h2>
          <p className="text-sm text-muted-foreground">
            ≈ +{formatNumber(totalImpact)} clicks/month available across {all.length} opportunities.
          </p>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link href={`${base}/opportunities`}>
            View all <ArrowRight />
          </Link>
        </Button>
      </div>
      <div className="flex flex-col gap-3">
        {all.slice(0, 3).map((o) => (
          <OpportunityCard key={o.id} kind={o.kind} title={o.title} why={o.why} impactClicks={o.impactClicks} compact />
        ))}
      </div>
    </>
  );
}

/** Until the opportunity engine runs (Prompt 8). */
function OpportunitiesPending() {
  return (
    <>
      <h2 id="opps-title" className="mb-3 text-[15px] font-semibold tracking-tight">
        Do these next
      </h2>
      <div className="flex flex-col items-center rounded-xl border border-dashed bg-card px-6 py-10 text-center">
        <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary-soft-foreground">
          <Lightbulb className="size-5" aria-hidden />
        </div>
        <p className="font-medium">Your first opportunities are on the way</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          We&apos;ll rank the fixes with the biggest payoff here, each with an estimate of the clicks it&apos;s worth.
        </p>
      </div>
    </>
  );
}

function MoverList({ title, rows }: { title: string; rows: Mover[] }) {
  if (rows.length === 0) return null;
  return (
    <div>
      <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h3>
      <ul className="divide-y">
        {rows.map((r) => {
          const up = r.clicksChange >= 0;
          const Arrow = up ? ArrowUp : ArrowDown;
          return (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{r.query}</span>
                {r.isBranded && (
                  <Badge variant="outline" className="shrink-0">
                    Brand
                  </Badge>
                )}
              </span>
              <span className={`inline-flex shrink-0 items-center gap-0.5 font-medium tabular ${up ? "text-good" : "text-bad"}`}>
                <Arrow className="size-3.5" aria-hidden />
                {formatNumber(Math.abs(r.clicksChange))}
                <span className="sr-only">{up ? "more" : "fewer"} clicks</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading overview">
      <Skeleton className="mb-2 h-7 w-40" />
      <Skeleton className="mb-6 h-4 w-80 max-w-full" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <KpiCardSkeleton key={i} />
        ))}
      </div>
      <Skeleton className="mt-6 h-[380px] w-full rounded-xl" />
      <div className="mt-6 grid gap-4 lg:grid-cols-5 lg:gap-6">
        <Skeleton className="h-64 rounded-xl lg:col-span-3" />
        <Skeleton className="h-64 rounded-xl lg:col-span-2" />
      </div>
    </div>
  );
}
