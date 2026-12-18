import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthCard, AuthFormSkeleton, TextLink } from "@/components/auth/auth-card";

export const metadata = { title: "Sign in" };

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <AuthCard
      title="Sign in to SimpleRank"
      description="No password needed. We'll email you a link and a code."
      footer={
        <>
          New here? <TextLink href="/signup">Create a free account</TextLink>
        </>
      }
    >
      <Suspense fallback={<AuthFormSkeleton />}>
        <LoginForm searchParams={props.searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function LoginForm({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return <AuthForm mode="login" next={one(sp.next)} error={one(sp.error)} />;
}
