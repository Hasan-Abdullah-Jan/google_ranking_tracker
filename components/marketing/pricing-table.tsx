import Link from "next/link";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PLANS, PLAN_COPY, PLAN_IDS, planFeatures } from "@/lib/plans";
import { cn } from "@/lib/utils";

/** Plans rendered straight from lib/plans.ts, so the page can never promise more than the server enforces. */
export function PricingTable({ headingLevel = "h3" }: { headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {PLAN_IDS.map((id) => {
        const copy = PLAN_COPY[id];
        const price = PLANS[id].price;
        return (
          <div
            key={id}
            className={cn(
              "relative flex flex-col rounded-xl border bg-card p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
              copy.highlight && "border-primary ring-1 ring-primary",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <Heading className="text-base font-semibold tracking-tight">{copy.name}</Heading>
              {copy.highlight && <Badge variant="primary">Most popular</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{copy.tagline}</p>
            <p className="mt-5 flex items-baseline gap-1">
              <span className="text-3xl font-semibold tracking-tight tabular">${price}</span>
              <span className="text-sm text-muted-foreground">{price === 0 ? "forever" : "/month"}</span>
            </p>
            <Button className="mt-5 w-full" variant={copy.highlight ? "default" : "outline"} asChild>
              <Link href={id === "free" ? "/signup" : `/signup?plan=${id}`}>
                {id === "free" ? "Start free" : `Choose ${copy.name}`}
              </Link>
            </Button>
            <ul className="mt-6 flex flex-col gap-2.5 text-sm">
              {planFeatures(id).map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-good" aria-hidden />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
