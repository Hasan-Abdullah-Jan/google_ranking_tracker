import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { OpportunityActions } from "@/components/opportunity-actions";
import { OpportunityCard } from "@/components/opportunity-card";
import { PageContainer, PageHeader } from "@/components/page-header";
import { getOpportunities } from "@/lib/demo/data";
import { formatNumber } from "@/lib/format";
import { loadSitePage } from "@/lib/site-page";
import { SyncPending } from "@/components/sync-pending";

export const metadata = { title: "Opportunities" };

export default function OpportunitiesPage(props: PageProps<"/sites/[siteId]/opportunities">) {
  return (
    <PageContainer className="max-w-4xl">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Opportunities {...props} />
      </Suspense>
    </PageContainer>
  );
}

// Demo items until Prompt 8's opportunity engine fills `recommendations`.
async function Opportunities(props: PageProps<"/sites/[siteId]/opportunities">) {
  const page = await loadSitePage(props);
  if (!page.ready) {
    return (
      <>
        <PageHeader title="Opportunities" description="Ranked actions that win you more clicks, estimated from your own data." />
        <SyncPending site={page.site} />
      </>
    );
  }
  const items = getOpportunities();
  const total = items.reduce((s, o) => s + o.impactClicks, 0);
  return (
    <>
      <PageHeader
        title="Opportunities"
        description={`Ranked by estimated impact: ≈ +${formatNumber(total)} clicks/month if you work through this list. Estimates come from your own Search Console data.`}
      />
      <ol className="flex flex-col gap-3">
        {items.map((o) => (
          <li key={o.id}>
            <OpportunityCard kind={o.kind} title={o.title} why={o.why} howToFix={o.howToFix} impactClicks={o.impactClicks} actions={<OpportunityActions />} />
          </li>
        ))}
      </ol>
    </>
  );
}
