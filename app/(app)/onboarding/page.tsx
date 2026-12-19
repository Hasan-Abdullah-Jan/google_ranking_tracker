import { Suspense } from "react";
import Link from "next/link";
import { AlertCircle, ExternalLink, Lock, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { GoogleIcon } from "@/components/auth/google-icon";
import { OnboardingSteps, googleErrorMessage } from "@/components/onboarding/steps";
import { PropertyPicker, type PickerGroup } from "@/components/onboarding/property-picker";
import { PageContainer } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { googleConnectAvailable } from "@/lib/google/mode";
import { describeProperty, preferredSite } from "@/lib/google/sites";
import { addedSiteIds, listConnections, listPropertiesByConnection, siteLimit } from "@/lib/onboarding";
import { PLAN_COPY } from "@/lib/plans";

export const metadata = { title: "Add a website" };

export default function OnboardingPage(props: PageProps<"/onboarding">) {
  return (
    <PageContainer className="max-w-2xl">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Onboarding searchParams={props.searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function Onboarding({ searchParams }: Pick<PageProps<"/onboarding">, "searchParams">) {
  const user = await requireUser("/onboarding");
  const sp = await searchParams;
  const error = googleErrorMessage(Array.isArray(sp.error) ? sp.error[0] : sp.error);
  const connections = await listConnections();

  if (connections.length === 0) {
    return (
      <>
        <OnboardingSteps current={0} />
        <ConnectCard firstName={user.name?.split(" ")[0]} error={error} available={googleConnectAvailable()} />
      </>
    );
  }

  const [byConnection, added, limits] = await Promise.all([listPropertiesByConnection(connections), addedSiteIds(), siteLimit(user.id)]);
  const groups: PickerGroup[] = byConnection
    .filter((c) => c.sites.length > 0)
    .map((c) => ({
      email: c.connection.email,
      properties: c.sites.map((s) => ({ value: `${c.connection.id}|${s.siteUrl}`, ...describeProperty(s.siteUrl), addedSiteId: added.get(s.siteUrl) })),
    }));
  const firstNew = byConnection.flatMap((c) => {
    const choice = preferredSite(c.sites.filter((s) => !added.has(s.siteUrl)));
    return choice ? [`${c.connection.id}|${choice.siteUrl}`] : [];
  })[0];
  const revoked = byConnection.filter((c) => c.problem === "revoked").map((c) => c.connection.email);
  const failed = byConnection.some((c) => c.problem === "failed");
  const atLimit =
    limits.used >= limits.limit
      ? `Your ${PLAN_COPY[limits.plan].name} plan includes ${limits.limit} website${limits.limit === 1 ? "" : "s"}, and you're using ${limits.used}. Remove one in Settings, or upgrade to add more.`
      : null;

  return (
    <>
      <OnboardingSteps current={1} />
      <Card className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Pick your website</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          These are the sites in your Google Search Console. We&apos;ve picked the domain property where there is one, because it covers
          every subdomain and both http and https.
        </p>

        {error && <Notice>{error}</Notice>}
        {revoked.length > 0 && (
          <Notice>
            Google access for {revoked.join(", ")} was removed or has expired.{" "}
            <a href="/api/google/connect" className="font-medium underline underline-offset-2">
              Reconnect Google
            </a>
          </Notice>
        )}
        {failed && <Notice>We couldn&apos;t reach Google Search Console for one of your accounts. Refresh to try again.</Notice>}

        <div className="mt-6">
          {groups.length > 0 ? <PropertyPicker groups={groups} defaultValue={firstNew} atLimit={atLimit} /> : <NoProperties emails={connections.map((c) => c.email)} />}
        </div>
      </Card>
    </>
  );
}

function ConnectCard({ firstName, error, available }: { firstName?: string; error: string | null; available: boolean }) {
  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{firstName ? `Welcome, ${firstName}!` : "Welcome to SimpleRank!"}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Connect Google Search Console so we can show you how people find your site, which searches are growing, and what to fix first.
        It takes about a minute.
      </p>
      {error && <Notice>{error}</Notice>}
      <ul className="mt-6 flex flex-col gap-3 text-sm">
        <li className="flex gap-3">
          <Search className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            <strong className="font-medium">Read-only access.</strong> We read your search performance. We can&apos;t change anything in
            your Google account.
          </span>
        </li>
        <li className="flex gap-3">
          <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            <strong className="font-medium">Yours alone.</strong> Your data is never sold, shared or used to train AI. Disconnect any time.
          </span>
        </li>
      </ul>
      {available ? (
        <Button size="lg" variant="outline" className="mt-8 w-full sm:w-auto" asChild>
          {/* A route handler that redirects to Google: needs a full page load. */}
          <a href="/api/google/connect">
            <GoogleIcon className="size-4" />
            Connect Google Search Console
          </a>
        </Button>
      ) : (
        <>
          <Button size="lg" variant="outline" className="mt-8 w-full sm:w-auto" disabled>
            <GoogleIcon className="size-4" />
            Connect Google Search Console
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">Connecting opens soon. Meanwhile, the demo shows what you&apos;ll get.</p>
        </>
      )}
      <p className="mt-6 text-sm text-muted-foreground">
        Want to look around first?{" "}
        <Link href="/sites/demo/overview" className="font-medium text-primary underline-offset-4 hover:underline">
          Explore the demo dashboard
        </Link>
      </p>
    </Card>
  );
}

function NoProperties({ emails }: { emails: string[] }) {
  return (
    <div className="rounded-lg border border-dashed p-5">
      <h2 className="font-medium">No verified websites in {emails.join(" or ")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        SimpleRank reads your data from Google Search Console. Add your website there (it&apos;s free and takes a few minutes), then come
        back. Google starts collecting data from the day your site is verified.
      </p>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Open Search Console and choose &ldquo;Domain&rdquo; as the property type.</li>
        <li>Verify it with the DNS record Google shows you.</li>
        <li>Come back here and check again.</li>
      </ol>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="outline" size="sm" asChild>
          <a href="https://search.google.com/search-console/welcome" target="_blank" rel="noopener noreferrer">
            Open Search Console <ExternalLink />
          </a>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/onboarding" prefetch={false}>
            <RefreshCw /> Check again
          </Link>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <a href="/api/google/connect">Use a different Google account</a>
        </Button>
      </div>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="mt-5 flex items-start gap-2 rounded-md border border-bad/30 bg-bad/5 px-3 py-2 text-sm text-bad">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}
