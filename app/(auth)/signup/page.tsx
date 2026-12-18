import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthCard, AuthFormSkeleton, TextLink } from "@/components/auth/auth-card";
import { PLAN_COPY, isPlanId } from "@/lib/plans";

export const metadata = { title: "Create your free account" };

export default function SignupPage(props: PageProps<"/signup">) {
  return (
    <AuthCard
      title="Create your free account"
      description="Free forever for one website. No card needed."
      footer={
        <>
          Already have an account? <TextLink href="/login">Sign in</TextLink>
        </>
      }
    >
      <Suspense fallback={<AuthFormSkeleton />}>
        <SignupForm searchParams={props.searchParams} />
      </Suspense>
      <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
        By creating an account you agree to our <TextLink href="/terms">Terms</TextLink> and{" "}
        <TextLink href="/privacy">Privacy Policy</TextLink>.
      </p>
    </AuthCard>
  );
}

async function SignupForm({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const plan = one(sp.plan);
  const paid = isPlanId(plan) && plan !== "free";
  return (
    <>
      {paid && (
        <p className="mb-5 rounded-md bg-primary-soft px-3 py-2 text-sm text-primary-soft-foreground">
          You picked <strong>{PLAN_COPY[plan].name}</strong>. Start free, connect your site, and upgrade from Billing when
          you&apos;re ready.
        </p>
      )}
      <AuthForm mode="signup" next={one(sp.next)} plan={isPlanId(plan) ? plan : undefined} error={one(sp.error)} />
    </>
  );
}
