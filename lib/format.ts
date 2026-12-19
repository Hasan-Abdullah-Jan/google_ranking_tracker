/** Display formatting and period-over-period deltas. Pure functions: safe on server and client. */

export type MetricFormat = "number" | "percent" | "position";

const fullNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** 1,284 · 12.9K · 4.2M. Compacts from 10,000 up so small counts stay exact. */
export function formatNumber(value: number, { compact = true } = {}): string {
  return compact && Math.abs(value) >= 10_000 ? compactNumber.format(value) : fullNumber.format(value);
}

/** CTR is stored as a ratio (0.042) and shown as a percentage (4.2%). */
export function formatPercent(ratio: number, digits = 1): string {
  return `${(ratio * 100).toFixed(digits)}%`;
}

/** Average position: one decimal, the way Search Console shows it. */
export function formatPosition(position: number): string {
  return position.toFixed(1);
}

export function formatMetric(value: number, format: MetricFormat, opts?: { compact?: boolean }): string {
  if (format === "percent") return formatPercent(value);
  if (format === "position") return formatPosition(value);
  return formatNumber(value, opts);
}

export type Delta = {
  /** Arrow to draw. For position, "up" means the site moved UP the results (the number got smaller). */
  direction: "up" | "down" | "flat";
  /** Colour to use. Never shown without the arrow and the label. */
  sentiment: "good" | "bad" | "neutral";
  /** Magnitude only, e.g. "12.4%", "0.6 pts", "2.3". The arrow carries the sign. */
  label: string;
  /** Screen-reader sentence, e.g. "up 12.4% vs previous period". */
  description: string;
};

/**
 * Change between two periods.
 * - number: relative change (%).
 * - percent (CTR): percentage-point change, since relative change of a ratio confuses people.
 * - position: absolute change, where a smaller number is better.
 * `lowerIsBetter` inverts the colour for other metrics (e.g. a count of errors).
 * Returns null when there is nothing meaningful to compare.
 */
export function computeDelta(
  current: number | null | undefined,
  previous: number | null | undefined,
  format: MetricFormat,
  { lowerIsBetter = false, period = "previous period" } = {},
): Delta | null {
  if (current == null || previous == null || !Number.isFinite(current) || !Number.isFinite(previous)) return null;

  let change: number; // signed, in display units, positive = "up" arrow
  let label: string;
  let flat: boolean;

  if (format === "position") {
    change = previous - current; // 9 → 5 is +4: moved up
    flat = Math.abs(change) < 0.05;
    label = Math.abs(change).toFixed(1);
  } else if (format === "percent") {
    change = (current - previous) * 100;
    flat = Math.abs(change) < 0.05;
    label = `${Math.abs(change).toFixed(1)} pts`;
  } else {
    if (previous === 0) return null;
    change = ((current - previous) / previous) * 100;
    flat = Math.abs(change) < 0.05;
    label = `${Math.abs(change).toFixed(1)}%`;
  }

  if (flat) {
    return { direction: "flat", sentiment: "neutral", label: format === "number" ? "0%" : format === "percent" ? "0 pts" : "0", description: `unchanged vs ${period}` };
  }
  const direction = change > 0 ? "up" : "down";
  // Position already encodes "better" in its arrow; other metrics are good when up unless lowerIsBetter.
  const good = format === "position" ? direction === "up" : (direction === "up") !== lowerIsBetter;
  const verb = format === "position" ? (direction === "up" ? "moved up" : "moved down") : direction;
  return { direction, sentiment: good ? "good" : "bad", label, description: `${verb} ${label} vs ${period}` };
}
