/**
 * Date helpers. Dates are ISO "YYYY-MM-DD" strings (Search Console reports whole days in Pacific Time),
 * and all arithmetic is done in UTC so results never shift with the server's or browser's timezone.
 */

/** Ranges are multiples of 7 days so weekday patterns cancel out when comparing periods (blueprint §6). */
export const RANGE_PRESETS = [
  { id: "7d", label: "Last 7 days", short: "7D", days: 7 },
  { id: "28d", label: "Last 28 days", short: "28D", days: 28 },
  { id: "3m", label: "Last 3 months", short: "3M", days: 91 },
  { id: "6m", label: "Last 6 months", short: "6M", days: 182 },
  { id: "12m", label: "Last 12 months", short: "12M", days: 364 },
  { id: "16m", label: "Last 16 months", short: "16M", days: 476 },
] as const;

export type RangeId = (typeof RANGE_PRESETS)[number]["id"];
export type RangePreset = (typeof RANGE_PRESETS)[number];
export const DEFAULT_RANGE: RangeId = "28d";

export function getPreset(id: RangeId): RangePreset {
  return RANGE_PRESETS.find((p) => p.id === id)!;
}

/** Accepts a raw `?range=` value; anything unknown falls back to the default. */
export function parseRange(value: string | string[] | null | undefined): RangeId {
  const v = Array.isArray(value) ? value[0] : value;
  return RANGE_PRESETS.some((p) => p.id === v) ? (v as RangeId) : DEFAULT_RANGE;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function toUtc(iso: string): Date {
  if (!ISO.test(iso)) throw new Error(`Invalid ISO date: ${iso}`);
  return new Date(`${iso}T00:00:00Z`);
}

export function addDays(iso: string, days: number): string {
  const d = toUtc(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtc(b).getTime() - toUtc(a).getTime()) / 86_400_000);
}

export type ResolvedRange = { id: RangeId; start: string; end: string; prevStart: string; prevEnd: string; days: number };

/**
 * Inclusive range ending at `end`, plus the equal-length period just before it.
 * Pass the site's latest data date as `end`, never today: Search Console lags 2–3 days.
 */
export function resolveRange(id: RangeId, end: string): ResolvedRange {
  const { days } = getPreset(id);
  const start = addDays(end, -(days - 1));
  return { id, start, end, prevEnd: addDays(start, -1), prevStart: addDays(start, -days), days };
}

/** What the selected range is compared with. "year" is the same weekdays 52 weeks earlier, so weekly patterns line up. */
export type Comparison = "previous" | "year";
export const YEAR_COMPARISON_MIN_DAYS = 28;

export function parseComparison(value: string | string[] | null | undefined): Comparison {
  const v = Array.isArray(value) ? value[0] : value;
  return v === "year" ? "year" : "previous";
}

export type ComparisonPeriod = { mode: Comparison; start: string; end: string; label: string };

/** The comparison period for a range. Year-over-year needs at least 28 days (blueprint §6); shorter ranges compare with the previous period. */
export function resolveComparison(range: ResolvedRange, mode: Comparison): ComparisonPeriod {
  if (mode === "year" && range.days >= YEAR_COMPARISON_MIN_DAYS) {
    return { mode, start: addDays(range.start, -364), end: addDays(range.end, -364), label: "same period last year" };
  }
  const preset = getPreset(range.id);
  return { mode: "previous", start: range.prevStart, end: range.prevEnd, label: `previous ${preset.label.replace("Last ", "")}` };
}

/** Every day from start to end, inclusive. */
export function eachDay(start: string, end: string): string[] {
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  return days;
}

const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const monthDayYear = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** "Dec 15" or "Dec 15, 2026". */
export function formatDate(iso: string, { withYear = false } = {}): string {
  return (withYear ? monthDayYear : monthDay).format(toUtc(iso));
}

/** "2 h ago", "3 d ago", "just now". `now` is passed in so render stays deterministic. */
export function formatRelative(fromIso: string, now: number): string {
  const mins = Math.floor((now - new Date(fromIso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}
