import { addDays } from "@/lib/dates";

/** Search Console reports days in Pacific Time (blueprint §4.4), so "today" must be computed there. */

const pacific = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" });

export function pacificToday(now: Date = new Date()): string {
  return pacific.format(now); // en-CA formats as YYYY-MM-DD
}

/** Same day `months` earlier, clamped to the month's last day (Mar 31 − 1 month → Feb 28/29). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

export type DateWindow = { key: string; start: string; end: string };

/** Google keeps 16 months of Search Console history. */
export const HISTORY_MONTHS = 16;
export const RECENT_DAYS = 28;

/**
 * The backfill plan for a new website (blueprint §5.2): the last 28 days first, so the dashboard is useful in
 * about a minute, then calendar-month windows reaching back 16 months. Windows are contiguous and never overlap.
 */
export function backfillWindows(today: string): DateWindow[] {
  const recentEnd = addDays(today, -1);
  const recentStart = addDays(recentEnd, -(RECENT_DAYS - 1));
  const windows: DateWindow[] = [{ key: "recent", start: recentStart, end: recentEnd }];

  const historyStart = addMonths(today, -HISTORY_MONTHS);
  let end = addDays(recentStart, -1);
  while (end >= historyStart) {
    const monthStart = `${end.slice(0, 7)}-01`;
    const start = monthStart < historyStart ? historyStart : monthStart;
    windows.push({ key: end.slice(0, 7), start, end });
    end = addDays(start, -1);
  }
  return windows;
}
