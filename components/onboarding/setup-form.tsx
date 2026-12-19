"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { finishSetup, type FormState } from "@/app/(app)/onboarding/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isBranded } from "@/lib/brand";
import { formatNumber, formatPosition } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Suggestion = { query: string; clicks: number; position: number };

/** Brand terms plus the keywords to track, with a live count against the plan's limit. */
export function SetupForm({
  websiteId,
  brandTerms,
  suggestions,
  limit,
  suggestionsFailed,
}: {
  websiteId: string;
  brandTerms: string[];
  suggestions: Suggestion[];
  limit: number;
  suggestionsFailed: boolean;
}) {
  const [state, action] = React.useActionState<FormState, FormData>(finishSetup.bind(null, websiteId), { status: "idle" });
  const [brand, setBrand] = React.useState(brandTerms.join(", "));
  const [picked, setPicked] = React.useState<Set<string>>(() => new Set(suggestions.slice(0, Math.min(10, limit)).map((s) => s.query)));
  const [custom, setCustom] = React.useState("");

  const customCount = custom.split(/[\n,]/).map((q) => q.trim()).filter(Boolean).length;
  const total = picked.size + customCount;
  const over = total > limit;
  const terms = brand.split(",");

  const toggle = (query: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(query)) next.delete(query);
      else next.add(query);
      return next;
    });

  return (
    <form action={action} className="flex flex-col gap-8">
      <section className="flex flex-col gap-2">
        <Label htmlFor="brandTerms">Your brand names</Label>
        <p className="text-sm text-muted-foreground">
          Searches for your own name are counted separately, so growth from new customers stays visible. Separate names with commas.
        </p>
        <Input id="brandTerms" name="brandTerms" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="acme, acme shop" />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium">Keywords to track</h2>
            <p className="text-sm text-muted-foreground">Your top searches from the last 28 days. Tracked keywords get daily history and alerts.</p>
          </div>
          <span className={cn("text-sm font-medium tabular", over ? "text-bad" : "text-muted-foreground")} aria-live="polite">
            {total} / {limit} selected
          </span>
        </div>

        {suggestions.length > 0 ? (
          <ul className="divide-y rounded-lg border bg-card">
            {suggestions.map((s) => {
              const branded = isBranded(s.query, terms);
              return (
                <li key={s.query}>
                  <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-accent">
                    <input
                      type="checkbox"
                      name="keywords"
                      value={s.query}
                      checked={picked.has(s.query)}
                      onChange={() => toggle(s.query)}
                      className="size-4 accent-[var(--primary)]"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm">{s.query}</span>
                    {branded && <Badge variant="outline">Brand</Badge>}
                    <span className="hidden w-20 text-right text-xs text-muted-foreground tabular sm:block">{formatNumber(s.clicks)} clicks</span>
                    <span className="w-16 text-right text-xs text-muted-foreground tabular">pos. {formatPosition(s.position)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            {suggestionsFailed
              ? "We couldn't load suggestions from Google right now. Add keywords below, or skip this and pick them later."
              : "No searches yet for this site in the last 28 days. Add keywords you care about below."}
          </p>
        )}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="custom">Add your own</Label>
          <textarea
            id="custom"
            name="custom"
            rows={2}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="One per line, or separated by commas"
            className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          />
        </div>
      </section>

      {(state.status === "error" || over) && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-bad/30 bg-bad/5 px-3 py-2 text-sm text-bad">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>{state.status === "error" ? state.message : `Your plan tracks up to ${limit} keywords. Untick ${total - limit} to continue.`}</p>
        </div>
      )}

      <FinishButton disabled={over} />
    </form>
  );
}

function FinishButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="self-start" disabled={disabled || pending}>
      {pending ? (
        <>
          <Loader2 className="animate-spin" aria-hidden /> Saving…
        </>
      ) : (
        <>
          Go to my dashboard <ArrowRight />
        </>
      )}
    </Button>
  );
}
