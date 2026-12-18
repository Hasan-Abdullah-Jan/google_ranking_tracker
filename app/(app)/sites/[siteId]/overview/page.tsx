import { Suspense } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard, KpiCardSkeleton } from "@/components/kpi-card";
import { OpportunityCard } from "@/components/opportunity-card";
import { PageContainer, PageHeader } from "@/components/page-header";
import { TrendChart } from "@/components/trend-chart";
import { getDailyPerformance, getKeywords, getOpportunities } from "@/lib/demo/data";
import { formatNumber } from "@/lib/format";
import { summarize } from "@/lib/metrics";
import { loadSitePage } from "@/lib/site-page";
import { SyncPending } from "@/components/sync-pending";

export const metadata = { title: "Overview" };

const HELP = {
  clicks: "How many times someone clicked through to your site from Google search.",
  impressions: "How many times your site appeared in someone's Google results, even if they didn't scroll to it.",
  ctr: "Click-through rate: the share of impressions that turned into clicks.",
  position: "Where you usually appear in Google results. 1–10 is page one, and lower is better.",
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

// Demo data until Prompt 5 swaps in rpc('get_overview') and search_performance.
async function Overview(props: PageProps<"/sites/[siteId]/overview">) {
  const page = await loadSitePage(props);
  if (!page.ready) {
    return (
      <>
        <PageHeader title="Overview" description={`How ${page.site.domain} performs on Google search.`} />
        <SyncPending site={page.site} />
      </>
    );
  }
  const { site, range, preset } = page;
  const current = getDailyPerformance(site, range.start, range.end);
  const previousRows = getDailyPerformance(site, range.prevStart, range.prevEnd);
  // Only compare against a complete previous period; a partial one would show fake changes.
  const previous = previousRows.length === range.days ? previousRows : [];
  const cur = summarize(current);
  const prev = previous.length ? summarize(previous) : null;
  const periodLabel = `previous ${preset.label.replace("Last ", "")}`;

  const keywords = getKeywords();
  const gainers = [...keywords].sort((a, b) => b.clicksChange - a.clicksChange).slice(0, 3);
  const losers = [...keywords].sort((a, b) => a.clicksChange - b.clicksChange).slice(0, 3);
  const opportunities = getOpportunities().slice(0, 3);
  const totalImpact = getOpportunities().reduce((sum, o) => sum + o.impactClicks, 0);
  const base = `/sites/${site.id}`;

  return (
    <>
      <PageHeader
        title="Overview"
        description={`How ${site.domain} performs on Google search, ${preset.label.toLowerCase()} vs the ${periodLabel}.`}
      />

      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <KpiCard label="Clicks" value={cur.clicks} previous={prev?.clicks ?? undefined} help={HELP.clicks} periodLabel={periodLabel} />
        <KpiCard label="Impressions" value={cur.impressions} previous={prev?.impressions ?? undefined} help={HELP.impressions} periodLabel={periodLabel} />
        <KpiCard label="CTR" value={cur.ctr} format="percent" previous={prev ? prev.ctr : undefined} help={HELP.ctr} periodLabel={periodLabel} />
        <KpiCard label="Avg. position" value={cur.position} format="position" previous={prev ? prev.position : undefined} help={HELP.position} periodLabel={periodLabel} />
      </section>

      <Card className="mt-4 lg:mt-6">
        <CardHeader>
          <div>
            <CardTitle>Performance</CardTitle>
            <CardDescription>Daily totals from Google Search Console.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <TrendChart
            current={current}
            previous={previous}
            currentLabel={preset.label}
            previousLabel={previous.length ? `Previous ${preset.label.replace("Last ", "")}` : undefined}
          />
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-5 lg:gap-6">
        <section aria-labelledby="opps-title" className="lg:col-span-3">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="opps-title" className="text-[15px] font-semibold tracking-tight">Do these next</h2>
              <p className="text-sm text-muted-foreground">
                ≈ +{formatNumber(totalImpact)} clicks/month available across {getOpportunities().length} opportunities.
              </p>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href={`${base}/opportunities`}>
                View all <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="flex flex-col gap-3">
            {opportunities.map((o) => (
              <OpportunityCard key={o.id} kind={o.kind} title={o.title} why={o.why} impactClicks={o.impactClicks} compact />
            ))}
          </div>
        </section>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Biggest movers</CardTitle>
              <CardDescription>Searches with the largest change in clicks.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <MoverList title="Gaining" rows={gainers} />
            <MoverList title="Losing" rows={losers} />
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

function MoverList({ title, rows }: { title: string; rows: { id: number; query: string; clicksChange: number }[] }) {
  return (
    <div>
      <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h3>
      <ul className="divide-y">
        {rows.map((r) => {
          const up = r.clicksChange >= 0;
          const Arrow = up ? ArrowUp : ArrowDown;
          return (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="truncate">{r.query}</span>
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
    </div>
  );
}
