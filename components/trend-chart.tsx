"use client";

import * as React from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Table2, LineChart as LineChartIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/dates";
import { formatMetric, type MetricFormat } from "@/lib/format";
import { buildChartPoints, type ChartMetric, type ChartPoint, type DailyRow } from "@/lib/metrics";
import { cn } from "@/lib/utils";

const METRICS: { id: ChartMetric; label: string; format: MetricFormat }[] = [
  { id: "clicks", label: "Clicks", format: "number" },
  { id: "impressions", label: "Impressions", format: "number" },
  { id: "ctr", label: "CTR", format: "percent" },
  { id: "position", label: "Position", format: "position" },
];

export type TrendChartProps = {
  current: DailyRow[];
  previous?: DailyRow[];
  /** Legend names, e.g. "Last 28 days" / "Previous 28 days". */
  currentLabel: string;
  previousLabel?: string;
  defaultMetric?: ChartMetric;
  height?: number;
};

/**
 * One metric at a time on a single axis (never dual-axis). Current period is the accent line with a soft
 * area; the comparison period is a recessive grey line; provisional days are dashed. Position uses a
 * reversed axis so "up" always means "better". Includes a crosshair tooltip and a table view.
 */
export function TrendChart({ current, previous = [], currentLabel, previousLabel, defaultMetric = "clicks", height = 260 }: TrendChartProps) {
  const [metric, setMetric] = React.useState<ChartMetric>(defaultMetric);
  const [compare, setCompare] = React.useState(previous.length > 0);
  const [view, setView] = React.useState<"chart" | "table">("chart");
  const meta = METRICS.find((m) => m.id === metric)!;
  const points = React.useMemo(() => buildChartPoints(current, previous, metric), [current, previous, metric]);
  const hasProvisional = points.some((p) => p.provisional);
  const showCompare = compare && previous.length > 0;
  const fmt = (v: number) => formatMetric(v, meta.format);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Metric" className="inline-flex max-w-full overflow-x-auto rounded-lg bg-muted p-0.5">
          {METRICS.map((m) => (
            <button
              key={m.id}
              role="tab"
              aria-selected={metric === m.id}
              onClick={() => setMetric(m.id)}
              className={cn(
                "whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] font-medium text-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                metric === m.id && "bg-card text-foreground shadow-sm",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          {previous.length > 0 && (
            <Button variant="ghost" size="sm" aria-pressed={compare} onClick={() => setCompare((c) => !c)}>
              <span className={cn("size-2 rounded-full", compare ? "bg-chart-compare" : "border border-muted-foreground")} />
              Compare
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setView((v) => (v === "chart" ? "table" : "chart"))}
            aria-label={view === "chart" ? "Show as table" : "Show as chart"}
          >
            {view === "chart" ? <Table2 /> : <LineChartIcon />}
            <span className="hidden sm:inline">{view === "chart" ? "Table" : "Chart"}</span>
          </Button>
        </div>
      </div>

      {/* Legend: two series, so identity never relies on colour alone. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <LegendItem swatch="bg-chart-1" label={currentLabel} />
        {showCompare && previousLabel && <LegendItem swatch="bg-chart-compare" label={previousLabel} />}
        {hasProvisional && view === "chart" && <LegendItem dashed label="Still being finalized by Google" />}
      </div>

      {view === "chart" ? (
        <div style={{ height }} className="-ml-2 tabular" aria-label={`${meta.label} over time chart`} role="img">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeWidth={1} />
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) => formatDate(d)}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                axisLine={{ stroke: "var(--chart-axis)" }}
                tickLine={false}
                minTickGap={40}
                tickMargin={8}
              />
              <YAxis
                width={48}
                reversed={metric === "position"}
                domain={metric === "position" ? ["dataMin - 1", "dataMax + 1"] : [0, "auto"]}
                allowDecimals={metric !== "clicks" && metric !== "impressions"}
                tickFormatter={(v: number) => (metric === "position" ? String(Math.round(v)) : fmt(v))}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickCount={5}
              />
              <Tooltip
                cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
                isAnimationActive={false}
                content={(props) => (
                  <ChartTooltip
                    active={props.active}
                    point={props.payload?.[0]?.payload as ChartPoint | undefined}
                    format={fmt}
                    showCompare={showCompare}
                  />
                )}
              />
              {showCompare && (
                <Line dataKey="previous" stroke="var(--chart-compare)" strokeWidth={1.5} dot={false} activeDot={false} isAnimationActive={false} />
              )}
              <Area
                dataKey="final"
                stroke="var(--chart-1)"
                strokeWidth={2}
                fill="var(--chart-1-soft)"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                connectNulls={false}
                isAnimationActive={false}
                baseValue={metric === "position" ? "dataMax" : 0}
              />
              <Line
                dataKey="fresh"
                stroke="var(--chart-1)"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="max-h-[320px] overflow-y-auto rounded-lg border">
          <Table>
            <TableHeader className="sticky top-0 bg-card">
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">{meta.label}</TableHead>
                {showCompare && <TableHead className="text-right">{previousLabel ?? "Previous"}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...points].reverse().map((p) => {
                const v = p.final ?? p.fresh;
                return (
                  <TableRow key={p.date}>
                    <TableCell>
                      {formatDate(p.date, { withYear: true })}
                      {p.provisional && <span className="ml-2 text-xs text-muted-foreground">provisional</span>}
                    </TableCell>
                    <TableCell className="text-right">{v == null ? "—" : fmt(v)}</TableCell>
                    {showCompare && <TableCell className="text-right text-muted-foreground">{p.previous == null ? "—" : fmt(p.previous)}</TableCell>}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function LegendItem({ swatch, label, dashed }: { swatch?: string; label: string; dashed?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {dashed ? (
        <svg width="16" height="2" aria-hidden className="text-chart-1">
          <line x1="0" y1="1" x2="16" y2="1" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" />
        </svg>
      ) : (
        <span aria-hidden className={cn("h-0.5 w-4 rounded-full", swatch)} />
      )}
      {label}
    </span>
  );
}

function ChartTooltip({ active, point, format, showCompare }: { active?: boolean; point?: ChartPoint; format: (v: number) => string; showCompare: boolean }) {
  if (!active || !point) return null;
  const value = point.final ?? point.fresh;
  return (
    <div className="min-w-40 rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg tabular">
      <Row swatch="bg-chart-1" label={formatDate(point.date, { withYear: true })} value={value == null ? "—" : format(value)} />
      {point.provisional && <p className="mt-0.5 pl-4 text-muted-foreground">Provisional</p>}
      {showCompare && point.previousDate && (
        <Row
          className="mt-1.5"
          swatch="bg-chart-compare"
          label={formatDate(point.previousDate, { withYear: true })}
          value={point.previous == null ? "—" : format(point.previous)}
        />
      )}
    </div>
  );
}

function Row({ swatch, label, value, className }: { swatch: string; label: string; value: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-4", className)}>
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <span aria-hidden className={cn("size-2 rounded-full", swatch)} />
        {label}
      </span>
      <span className="font-medium text-popover-foreground">{value}</span>
    </div>
  );
}
