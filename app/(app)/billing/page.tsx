import { Suspense } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer, PageHeader } from "@/components/page-header";
import { getSubscription } from "@/lib/account";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { PLANS, PLAN_COPY, planFeatures } from "@/lib/plans";

export const metadata = { title: "Billing" };

export default function BillingPage() {
  return (
    <PageContainer className="max-w-4xl">
      <PageHeader title="Billing" description="Your plan and what it includes." />
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
        <Billing />
      </Suspense>
    </PageContainer>
  );
}

async function Billing() {
  await requireUser("/billing");
  const sub = await getSubscription();
  const copy = PLAN_COPY[sub.plan];
  const price = PLANS[sub.plan].price;

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle className="flex items-center gap-2">
            {copy.name} plan <Badge variant="primary">Current</Badge>
          </CardTitle>
          <CardDescription>
            {price === 0 ? "Free forever." : `$${price}/month.`}
            {sub.currentPeriodEnd && ` Renews ${formatDate(sub.currentPeriodEnd.slice(0, 10), { withYear: true })}.`}
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/pricing">Compare plans</Link>
        </Button>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          {planFeatures(sub.plan).map((f) => (
            <li key={f} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-good" aria-hidden />
              {f}
            </li>
          ))}
        </ul>
        <p className="mt-5 text-xs text-muted-foreground">Paid plans and upgrades open soon.</p>
      </CardContent>
    </Card>
  );
}
