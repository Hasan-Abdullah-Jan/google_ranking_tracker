"use client";

import * as React from "react";
import { Clock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDate, formatRelative } from "@/lib/dates";
import { cn } from "@/lib/utils";

// The current minute, as an external store: stable between renders, null during prerender/SSR
// (Cache Components forbids reading the clock while prerendering).
function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 60_000);
  return () => clearInterval(id);
}
const currentMinute = () => Math.floor(Date.now() / 60_000) * 60_000;
const noTimeOnServer = () => null;

export type FreshnessBadgeProps = {
  /** Newest date with Search Console data (YYYY-MM-DD). */
  latestDataDate: string | null;
  /** When our last sync finished (ISO timestamp). */
  lastSyncedAt: string | null;
  className?: string;
};

/** "Google data through Dec 15 · synced 2 h ago". Always visible, so nobody mistakes Google's delay for a drop. */
export function FreshnessBadge({ latestDataDate, lastSyncedAt, className }: FreshnessBadgeProps) {
  const now = React.useSyncExternalStore(subscribe, currentMinute, noTimeOnServer);

  const label = latestDataDate ? `Data through ${formatDate(latestDataDate)}` : "Waiting for first sync";
  const synced = lastSyncedAt && now != null ? formatRelative(lastSyncedAt, now) : null;

  return (
    <Tooltip>
      <TooltipTrigger
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <Clock className="size-3.5" aria-hidden />
        <span className="whitespace-nowrap">{label}</span>
        {synced && <span className="hidden whitespace-nowrap sm:inline">· synced {synced}</span>}
      </TooltipTrigger>
      <TooltipContent>
        Google publishes search data with a 2–3 day delay. The newest days are marked as provisional until
        Google finalizes them, and we sync again every day.
      </TooltipContent>
    </Tooltip>
  );
}
