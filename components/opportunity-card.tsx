import { Copy, EyeOff, MousePointerClick, Target, TrendingDown, Wrench, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export type OpportunityKind = "striking_distance" | "low_ctr" | "decline" | "cannibalization" | "lost_query" | "not_indexed" | "audit";

const KINDS: Record<OpportunityKind, { label: string; icon: LucideIcon }> = {
  striking_distance: { label: "Almost page one", icon: Target },
  low_ctr: { label: "Low click rate", icon: MousePointerClick },
  decline: { label: "Losing clicks", icon: TrendingDown },
  lost_query: { label: "Lost search", icon: TrendingDown },
  cannibalization: { label: "Competing pages", icon: Copy },
  not_indexed: { label: "Not indexed", icon: EyeOff },
  audit: { label: "Site issue", icon: Wrench },
};

export type OpportunityCardProps = {
  kind: OpportunityKind;
  title: string;
  /** The numbers behind it, in one sentence. */
  why: string;
  howToFix?: string;
  /** Estimated extra clicks per 28 days. Always shown as an estimate (≈). */
  impactClicks: number;
  /** Compact layout for the Overview widget: hides "how to fix". */
  compact?: boolean;
  /** "Mark done" / "Dismiss" controls. */
  actions?: React.ReactNode;
  className?: string;
};

export function OpportunityCard({ kind, title, why, howToFix, impactClicks, compact, actions, className }: OpportunityCardProps) {
  const { label, icon: Icon } = KINDS[kind];
  return (
    <Card className={cn("flex flex-col gap-3 p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant="neutral">
          <Icon aria-hidden />
          {label}
        </Badge>
        {impactClicks > 0 && (
          <Badge variant="primary" className="tabular" title="Estimated extra clicks per month if fixed">
            ≈ +{formatNumber(impactClicks)} clicks/mo
          </Badge>
        )}
      </div>
      <div>
        <h3 className="text-[15px] font-semibold leading-snug tracking-tight">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{why}</p>
      </div>
      {!compact && howToFix && (
        <div className="rounded-lg bg-muted px-3 py-2.5 text-sm">
          <span className="font-medium">How to fix: </span>
          {howToFix}
        </div>
      )}
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </Card>
  );
}
