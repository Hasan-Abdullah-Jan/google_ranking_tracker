"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Wrench } from "lucide-react";
import { retryImport, runQueueNow } from "@/app/(app)/sites/[siteId]/sync-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { SyncStatus } from "@/lib/sync-status";

const POLL_MS = 3_000;

/**
 * Live history-import progress ("Importing history… 9/16"). Polls while windows are queued or running and
 * refreshes the page when the first data lands and when the import finishes. The server remounts it (by key)
 * whenever its own snapshot changes.
 */
export function SyncProgress({ siteId, initial, devTools }: { siteId: string; initial: SyncStatus; devTools: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const previous = useRef(initial);
  const [pending, start] = useTransition();
  const [devNote, setDevNote] = useState<string | null>(null);

  useEffect(() => {
    if (status.active === 0) return;
    let stopped = false;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/sites/${siteId}/sync-status`, { cache: "no-store" });
        if (!res.ok || stopped) return;
        const next = (await res.json()) as SyncStatus;
        const before = previous.current;
        previous.current = next;
        setStatus(next);
        if ((!before.latestDataDate && next.latestDataDate) || (before.active > 0 && next.active === 0)) router.refresh();
      } catch {
        // Offline for a moment: the next tick tries again.
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [siteId, status.active, router]);

  const { total, done, failed, active } = status;
  const finished = active === 0;
  const percent = total ? Math.round((done / total) * 100) : 0;

  let title: string;
  let detail: string;
  if (!finished && !status.latestDataDate) {
    title = "Importing your Search Console data";
    detail = "Your last 28 days come first, usually within a minute. Then we fill in the rest of your history.";
  } else if (!finished) {
    title = `Importing history… ${done}/${total}`;
    detail = "Your recent data is in. Older months keep arriving in the background; you can leave this page.";
  } else if (failed > 0) {
    title = "Part of your history didn't import";
    detail = status.needsReconnect
      ? "Google access was removed, so we couldn't finish. Reconnect Google in Settings, then try again."
      : `${failed} of ${total} parts couldn't be fetched from Google. Trying again usually works.`;
  } else {
    title = "History imported";
    detail = "Everything Google keeps for your plan is in. We'll add each new day automatically.";
  }

  const Icon = !finished ? Loader2 : failed > 0 ? AlertCircle : CheckCircle2;

  return (
    <Card className="p-5 sm:p-6" aria-live="polite">
      <div className="flex items-start gap-3">
        <Icon className={`mt-0.5 size-5 shrink-0 ${!finished ? "animate-spin text-primary" : failed > 0 ? "text-bad" : "text-good"}`} aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
          {total > 0 && (
            <div
              className="mt-4 h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label="History import"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={done}
              aria-valuetext={`${done} of ${total} parts imported`}
            >
              <div className={`h-full rounded-full transition-[width] duration-500 ${failed > 0 && finished ? "bg-bad" : "bg-primary"}`} style={{ width: `${percent}%` }} />
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {finished && failed > 0 && !status.needsReconnect && (
              <Button size="sm" variant="outline" disabled={pending} onClick={() => start(() => retryImport(siteId))}>
                Try again
              </Button>
            )}
            {finished && status.needsReconnect && (
              <Button size="sm" variant="outline" asChild>
                <a href="/settings">Open Settings</a>
              </Button>
            )}
            {devTools && !finished && (
              <Button
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const s = await runQueueNow();
                    setDevNote(`Ran ${s.claimed} job${s.claimed === 1 ? "" : "s"} in ${(s.ms / 1000).toFixed(1)} s`);
                  })
                }
              >
                {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Wrench aria-hidden />}
                Run queue now (dev)
              </Button>
            )}
            {devNote && <span className="text-xs text-muted-foreground">{devNote}</span>}
          </div>
        </div>
      </div>
    </Card>
  );
}
