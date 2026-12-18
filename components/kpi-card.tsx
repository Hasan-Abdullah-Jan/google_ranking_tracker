import { ArrowDown, ArrowUp, Info, Minus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { computeDelta, formatMetric, type MetricFormat } from "@/lib/format";
import { cn } from "@/lib/utils";

export type KpiCardProps = {
  label: string;
  value: number | null;
  format?: MetricFormat;
  /** Value for the comparison period; omit to hide the delta. */
  previous?: number | null;
  /** Inverts the delta colour for metrics where a decrease is good (e.g. errors). Position handles this itself. */
  lowerIsBetter?: boolean;
  /** Plain-English explanation shown in the info tooltip. */
  help?: string;
  /** e.g. "previous 28 days"; used in the delta's accessible description. */
  periodLabel?: string;
  className?: string;
};

const sentimentClass = {
  good: "bg-good-soft text-good",
  bad: "bg-bad-soft text-bad",
  neutral: "bg-muted text-muted-foreground",
} as const;

/** Stat tile: label · value (auto-compact) · delta vs a named period, coloured by whether the change is good. */
export function KpiCard({ label, value, format = "number", previous, lowerIsBetter, help, periodLabel = "previous period", className }: KpiCardProps) {
  const delta = previous === undefined ? null : computeDelta(value, previous, format, { lowerIsBetter, period: periodLabel });
  const Arrow = delta?.direction === "up" ? ArrowUp : delta?.direction === "down" ? ArrowDown : Minus;

  return (
    <Card className={cn("flex flex-col gap-3 p-4 sm:p-5", className)}>
      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <span>{label}</span>
        {help && (
          <Tooltip>
            <TooltipTrigger
              aria-label={`What is ${label.toLowerCase()}?`}
              className="rounded-full text-muted-foreground/70 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Info className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>{help}</TooltipContent>
          </Tooltip>
        )}
      </div>
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-x-3">
        <span className="text-2xl font-semibold tracking-tight sm:text-[28px]" data-testid="kpi-value">
          {value == null ? "—" : formatMetric(value, format)}
        </span>
        {delta && (
          <span
            data-sentiment={delta.sentiment}
            className={cn("inline-flex items-center sm:mb-1 gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium tabular", sentimentClass[delta.sentiment])}
          >
            <Arrow className="size-3" strokeWidth={2.5} aria-hidden />
            <span aria-hidden>{delta.label}</span>
            <span className="sr-only">{delta.description}</span>
          </span>
        )}
      </div>
    </Card>
  );
}

export function KpiCardSkeleton() {
  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-7 w-28" />
    </Card>
  );
}
