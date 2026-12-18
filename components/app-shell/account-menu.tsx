import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getUser } from "@/lib/auth";
import { AccountMenuButton } from "./account-menu-button";

/** Bottom of the sidebar: who's signed in, or a way to sign up from the demo. Reads cookies: render in <Suspense>. */
export async function AccountMenu() {
  const user = await getUser();
  if (!user) {
    return (
      <div className="flex flex-col gap-2 rounded-lg border bg-card p-3">
        <p className="text-xs text-muted-foreground">You&apos;re exploring the demo. Track your own site for free.</p>
        <Button size="sm" asChild>
          <Link href="/signup">Start free</Link>
        </Button>
        <Button size="sm" variant="ghost" asChild>
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    );
  }
  return <AccountMenuButton email={user.email ?? "Your account"} name={user.name} />;
}

export function AccountMenuSkeleton() {
  return <Skeleton className="h-11 w-full" aria-hidden />;
}
