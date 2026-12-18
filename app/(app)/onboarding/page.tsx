import { Suspense } from "react";
import Link from "next/link";
import { Check, Lock, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { GoogleIcon } from "@/components/auth/google-icon";
import { PageContainer } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const metadata = { title: "Add a website" };

export default function OnboardingPage() {
  return (
    <PageContainer className="max-w-2xl">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Onboarding />
      </Suspense>
    </PageContainer>
  );
}

const STEPS = ["Create your account", "Connect Google Search Console", "Pick your website"];
const CURRENT_STEP = 1;

async function Onboarding() {
  const user = await requireUser("/onboarding");
  const firstName = user.name?.split(" ")[0];

  return (
    <>
      <ol className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Setup progress">
        {STEPS.map((step, i) => (
          <li key={step} className="flex items-center gap-2" aria-current={i === CURRENT_STEP ? "step" : undefined}>
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                i < CURRENT_STEP && "bg-good text-white",
                i === CURRENT_STEP && "bg-primary text-primary-foreground",
                i > CURRENT_STEP && "border text-muted-foreground",
              )}
            >
              {i < CURRENT_STEP ? <Check className="size-3.5" aria-label="Done" /> : i + 1}
            </span>
            <span className={i === CURRENT_STEP ? "font-medium" : "text-muted-foreground"}>{step}</span>
          </li>
        ))}
      </ol>

      <Card className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {firstName ? `Welcome, ${firstName}!` : "Welcome to SimpleRank!"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Connect Google Search Console so we can show you how people find your site, which searches are growing, and what to fix
          first. It takes about a minute.
        </p>

        <ul className="mt-6 flex flex-col gap-3 text-sm">
          <li className="flex gap-3">
            <Search className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>
              <strong className="font-medium">Read-only access.</strong> We read your search performance. We can&apos;t change
              anything in your Google account.
            </span>
          </li>
          <li className="flex gap-3">
            <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>
              <strong className="font-medium">Yours alone.</strong> Your data is never sold, shared or used to train AI.
              Disconnect any time.
            </span>
          </li>
        </ul>

        {/* Enabled in Prompt 3, when /api/google/connect starts the Search Console consent flow. */}
        <Button size="lg" variant="outline" className="mt-8 w-full sm:w-auto" disabled>
          <GoogleIcon className="size-4" />
          Connect Google Search Console
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">Connecting opens soon. Meanwhile, the demo shows what you&apos;ll get.</p>
      </Card>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Want to look around first?{" "}
        <Link href="/sites/demo/overview" className="font-medium text-primary underline-offset-4 hover:underline">
          Explore the demo dashboard
        </Link>
      </p>
    </>
  );
}
