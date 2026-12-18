import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KeywordsTable } from "@/components/keywords-table";
import { PageContainer, PageHeader } from "@/components/page-header";
import { getKeywords } from "@/lib/demo/data";
import { loadSitePage } from "@/lib/site-page";
import { SyncPending } from "@/components/sync-pending";

export const metadata = { title: "Keywords" };

export default function KeywordsPage(props: PageProps<"/sites/[siteId]/keywords">) {
  return (
    <PageContainer>
      <PageHeader
        title="Keywords"
        description="The searches that show your site on Google. Star a keyword to track it closely."
      />
      <Suspense fallback={<Skeleton className="h-[480px] w-full rounded-xl" />}>
        <Keywords {...props} />
      </Suspense>
    </PageContainer>
  );
}

// Demo rows until Prompt 6 pages through rpc('get_keywords').
async function Keywords(props: PageProps<"/sites/[siteId]/keywords">) {
  const page = await loadSitePage(props);
  if (!page.ready) return <SyncPending site={page.site} />;
  return (
    <Card className="overflow-hidden py-1">
      <KeywordsTable rows={getKeywords()} />
      <p className="border-t px-5 py-3 text-xs text-muted-foreground">
        Google hides very rare searches for privacy, so these rows add up to less than your site total.
      </p>
    </Card>
  );
}
