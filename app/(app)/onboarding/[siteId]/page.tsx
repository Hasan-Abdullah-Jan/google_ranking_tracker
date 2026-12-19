import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { OnboardingSteps } from "@/components/onboarding/steps";
import { SetupForm, type Suggestion } from "@/components/onboarding/setup-form";
import { PageContainer } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { describeProperty } from "@/lib/google/sites";
import { getPlan, suggestKeywords } from "@/lib/onboarding";
import { PLANS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Choose what to track" };

export default function SetupPage(props: PageProps<"/onboarding/[siteId]">) {
  return (
    <PageContainer className="max-w-2xl">
      <OnboardingSteps current={2} />
      <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-xl" />}>
        <Setup params={props.params} />
      </Suspense>
    </PageContainer>
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Setup({ params }: Pick<PageProps<"/onboarding/[siteId]">, "params">) {
  const { siteId } = await params;
  const user = await requireUser(`/onboarding/${siteId}`);
  if (!UUID.test(siteId)) notFound();

  const supabase = await createClient();
  const { data: website } = await supabase
    .from("websites")
    .select("id, gsc_site_url, brand_terms, connection_id")
    .eq("id", siteId)
    .maybeSingle();
  if (!website) notFound();

  let suggestions: Suggestion[] = [];
  let failed = false;
  if (website.connection_id) {
    try {
      suggestions = await suggestKeywords(website.connection_id, website.gsc_site_url);
    } catch (err) {
      console.error("Keyword suggestions failed", err instanceof Error ? err.message : err);
      failed = true;
    }
  }
  const limit = PLANS[await getPlan(user.id)].trackedKeywords;

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Choose what to track</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        For <span className="font-medium text-foreground">{describeProperty(website.gsc_site_url).label}</span>. We&apos;re already
        importing your history in the background. You can change all of this later.
      </p>
      <div className="mt-6">
        <SetupForm websiteId={website.id} brandTerms={website.brand_terms} suggestions={suggestions} limit={limit} suggestionsFailed={failed} />
      </div>
    </Card>
  );
}
