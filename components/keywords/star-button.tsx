"use client";

import { startTransition, useOptimistic } from "react";
import { Star } from "lucide-react";
import { setTracked } from "@/app/(app)/sites/[siteId]/keywords/actions";
import { cn } from "@/lib/utils";

/**
 * ★ toggle. Flips at once; the server action enforces the plan limit and refreshes the page. If it refuses, the star
 * snaps back when the transition ends and the parent shows why.
 */
export function StarButton({
  siteId,
  keywordId,
  query,
  tracked,
  demo,
  onError,
}: {
  siteId: string;
  keywordId: string;
  query: string;
  tracked: boolean;
  demo: boolean;
  onError: (message: string | null) => void;
}) {
  const [optimistic, setOptimistic] = useOptimistic(tracked);

  function toggle() {
    const next = !optimistic;
    startTransition(async () => {
      setOptimistic(next);
      const result = await setTracked(siteId, keywordId, next);
      onError(result.ok ? null : result.message);
    });
  }

  return (
    <button
      type="button"
      aria-pressed={optimistic}
      aria-label={`Track “${query}”`}
      title={demo ? "Sign up to track your own keywords" : optimistic ? "Stop tracking" : "Track this keyword"}
      disabled={demo}
      onClick={toggle}
      className="-m-1 rounded p-1 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:hover:bg-transparent"
    >
      <Star className={cn("size-4", optimistic ? "fill-warning text-warning" : "text-muted-foreground/50")} aria-hidden />
    </button>
  );
}
