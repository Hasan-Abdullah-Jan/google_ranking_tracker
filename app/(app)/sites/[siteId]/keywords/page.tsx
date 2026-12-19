import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KeywordsView } from "@/components/keywords/keywords-view";
import { PageContainer, PageHeader } from "@/components/page-header";
import { SiteSync, SyncBanner } from "@/components/site-sync";
import { addDays, resolveComparison } from "@/lib/dates";
import { listKeywords, trackedUsage } from "@/lib/keyword-data";
import { PAGE_SIZE, SPARK_DAYS, parseKeywordParams } from "@/lib/keywords";
import { loadSitePage } from "@/lib/site-page";

export const metadata = { title: "Keywords" };

export default function KeywordsPage(props: PageProps<"/sites/[siteId]/keywords">) {
  return (
    <PageContainer>
      <PageHeader
        title="Keywords"
        description="The searches that show your site on Google, and the pages they land on. Star a search to track it closely."
      />
      <Suspense fallback={<KeywordsSkeleton />}>
        <Keywords {...props} />
      </Suspense>
    </PageContainer>
  );
}

async function Keywords(props: PageProps<"/sites/[siteId]/keywords">) {
  const page = await loadSitePage(props, { live: true });
  if (!page.ready) return <SiteSync site={page.site} />;

  const { site, range, preset } = page;
  const params = parseKeywordParams(await props.searchParams);
  const comparison = resolveComparison(range, page.comparison);
  const sparkStart = addDays(range.end, -(SPARK_DAYS - 1));
  const [list, usage] = await Promise.all([
    listKeywords(site, params, range, comparison, { limit: PAGE_SIZE, offset: (params.page - 1) * PAGE_SIZE, sparkStart }),
    trackedUsage(site),
  ]);

  return (
    <>
      <SyncBanner site={site} />
      <KeywordsView
        siteId={site.id}
        demo={site.isDemo}
        params={params}
        rows={list.rows}
        total={list.total}
        usage={usage}
        rangeLabel={preset.label}
        comparisonLabel={comparison.label}
        sparkDays={SPARK_DAYS}
      />
    </>
  );
}

function KeywordsSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <div className="flex justify-between">
        <Skeleton className="h-8 w-40 rounded-lg" />
        <Skeleton className="h-8 w-28 rounded-md" />
      </div>
      <Skeleton className="h-9 w-full max-w-md rounded-md" />
      <Card className="overflow-hidden p-0">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-b px-5 py-3 last:border-0">
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-12" />
            <Skeleton className="hidden h-4 w-16 md:block" />
            <Skeleton className="h-4 w-10" />
          </div>
        ))}
      </Card>
    </div>
  );
}
