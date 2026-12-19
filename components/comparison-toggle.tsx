"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { YEAR_COMPARISON_MIN_DAYS, parseComparison, type Comparison } from "@/lib/dates";
import { cn } from "@/lib/utils";

const OPTIONS: { id: Comparison; label: string }[] = [
  { id: "previous", label: "Previous period" },
  { id: "year", label: "Last year" },
];

/** Compare with the previous period or the same period last year. Lives in `?compare=` like the date range. */
export function ComparisonToggle({ rangeDays }: { rangeDays: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const yearAllowed = rangeDays >= YEAR_COMPARISON_MIN_DAYS;
  const selected = yearAllowed ? parseComparison(searchParams.get("compare")) : "previous";

  function select(id: Comparison) {
    const params = new URLSearchParams(searchParams.toString());
    if (id === "previous") params.delete("compare");
    else params.set("compare", id);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <div role="radiogroup" aria-label="Compare with" className="inline-flex rounded-lg bg-muted p-0.5">
      {OPTIONS.map((o) => {
        const disabled = o.id === "year" && !yearAllowed;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={selected === o.id}
            disabled={disabled}
            title={disabled ? `Year-over-year needs a range of ${YEAR_COMPARISON_MIN_DAYS} days or more` : undefined}
            onClick={() => select(o.id)}
            className={cn(
              "whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] font-medium text-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
              selected === o.id && "bg-card text-foreground shadow-sm",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Server fallback with the same footprint, for the Suspense boundary around the URL-reading toggle. */
export function ComparisonToggleSkeleton() {
  return <div className="h-8 w-[214px] rounded-lg bg-muted" aria-hidden />;
}
