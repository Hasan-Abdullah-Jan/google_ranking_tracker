import { Suspense } from "react";
import { Globe } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { PageContainer, PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PageContainer className="max-w-4xl">
      <PageHeader title="Settings" description="Your account, websites, Google connections and email preferences." />
      <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
        <Settings />
      </Suspense>
    </PageContainer>
  );
}

async function Settings() {
  const user = await requireUser("/settings");
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Account</CardTitle>
            <CardDescription>You sign in with this email.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            {user.name && <p className="truncate font-medium">{user.name}</p>}
            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
          </div>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm">
              Sign out
            </Button>
          </form>
        </CardContent>
      </Card>
      <EmptyState
        icon={Globe}
        title="Websites and Google connections"
        description="Once you connect Google, you'll manage your websites, brand terms and email reports here."
      />
    </div>
  );
}
