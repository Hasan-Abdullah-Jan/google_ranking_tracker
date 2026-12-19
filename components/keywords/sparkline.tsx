import { cn } from "@/lib/utils";

/**
 * Tiny trend line for a table row: no axes, scaled to its own max. 50 of these render per page, so it's plain SVG,
 * not a chart library. The label summarises the trend for screen readers.
 */
export function Sparkline({ values, label, className }: { values: number[]; label: string; className?: string }) {
  const width = 72;
  const height = 22;
  const max = Math.max(...values, 0);
  // A floor on the scale keeps a row with 0–2 clicks a day near the baseline instead of a full-height square wave.
  const scale = Math.max(max, 4);
  const step = values.length > 1 ? width / (values.length - 1) : width;
  const y = (v: number) => (max === 0 ? height - 1 : height - 1 - (v / scale) * (height - 2));
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const half = Math.floor(values.length / 2);
  const before = values.slice(0, half).reduce((a, b) => a + b, 0);
  const after = values.slice(values.length - half).reduce((a, b) => a + b, 0);
  const trend = max === 0 ? "no clicks" : after > before * 1.1 ? "rising" : after < before * 0.9 ? "falling" : "steady";

  return (
    <svg
      role="img"
      aria-label={`${label}: ${trend}`}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={cn("overflow-visible", max === 0 ? "text-muted-foreground/40" : "text-primary", className)}
    >
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
