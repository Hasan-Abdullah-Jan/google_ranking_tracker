import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { GoogleIcon } from "@/components/auth/google-icon";
import { PageContainer, PageHeader } from "@/components/page-header";
import { ConfirmAction } from "@/components/settings/confirm-action";
import { requireUser } from "@/lib/auth";
import { googleConnectAvailable } from "@/lib/google/mode";
import { describeProperty } from "@/lib/google/sites";
import { listConnections, type Connection } from "@/lib/onboarding";
import { createClient } from "@/lib/supabase/server";
import { disconnectGoogle, removeWebsite } from "./actions";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PageContainer className="max-w-4xl">
      <PageHeader title="Settings" description="Your account, websites and Google connections." />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Settings />
      </Suspense>
    </PageContainer>
  );
}

const STATUS: Record<Connection["status"], { label: string; variant: "good" | "bad" }> = {
  active: { label: "Connected", variant: "good" },
  revoked: { label: "Access removed", variant: "bad" },
  error: { label: "Needs attention", variant: "bad" },
};

async function Settings() {
  const user = await requireUser("/settings");
  const supabase = await createClient();
  const [connections, { data: websites, error }] = await Promise.all([
    listConnections(),
    supabase.from("websites").select("id, name, gsc_site_url, connection_id").order("created_at"),
  ]);
  if (error) throw new Error(`Could not load websites: ${error.message}`);
  const activeConnections = new Set(connections.filter((c) => c.status === "active").map((c) => c.id));
  const canConnect = googleConnectAvailable();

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

      <Card>
        <CardHeader className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Websites</CardTitle>
            <CardDescription>Removing a website deletes its history from SimpleRank. Your Search Console data isn&apos;t touched.</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/onboarding">
              <Plus /> Add website
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {websites && websites.length > 0 ? (
            <ul className="divide-y" aria-label="Your websites">
              {websites.map((w) => {
                const paused = !w.connection_id || !activeConnections.has(w.connection_id);
                const property = describeProperty(w.gsc_site_url);
                return (
                  <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate font-medium">
                        {w.name}
                        {paused && <Badge variant="bad">Paused</Badge>}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {property.label === w.name ? property.hint : property.label}
                        {paused && " · Reconnect the Google account that owns it to resume updates."}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/sites/${w.id}/overview`}>Open</Link>
                      </Button>
                      <ConfirmAction
                        label="Remove"
                        question={`Remove ${w.name} and its history?`}
                        confirmLabel="Remove"
                        action={removeWebsite.bind(null, w.id)}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No websites yet.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Google connections</CardTitle>
            <CardDescription>
              Read-only access to Search Console. Disconnecting revokes it at Google; your websites stay but stop updating.
            </CardDescription>
          </div>
          {canConnect && (
            <Button variant="outline" size="sm" asChild>
              <a href="/api/google/connect?next=/settings">
                <GoogleIcon className="size-4" /> Connect another account
              </a>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {connections.length > 0 ? (
            <ul className="divide-y" aria-label="Google connections">
              {connections.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium">{c.email}</span>
                    <Badge variant={STATUS[c.status].variant}>{STATUS[c.status].label}</Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    {c.status !== "active" && canConnect && (
                      <Button variant="soft" size="sm" asChild>
                        <a href="/api/google/connect?next=/settings">Reconnect</a>
                      </Button>
                    )}
                    <ConfirmAction
                      label="Disconnect"
                      question={`Disconnect ${c.email}?`}
                      confirmLabel="Disconnect"
                      action={disconnectGoogle.bind(null, c.id)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No Google account connected.{" "}
              <Link href="/onboarding" className="font-medium text-primary underline-offset-4 hover:underline">
                Connect one
              </Link>
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
