import { addDays } from "@/lib/dates";
import { addMonths, backfillWindows, HISTORY_MONTHS, type DateWindow } from "@/lib/gsc-dates";

/**
 * Pure decisions behind the sync engine (blueprint §5.3), kept free of I/O so they are unit-tested directly.
 * All dates are ISO `YYYY-MM-DD` in Pacific Time, as Search Console reports them.
 */

/** Days re-fetched on every daily sync: fresh days keep changing for 2–3 days after they first appear. */
export const RESYNC_DAYS = 3;
export const FIRST_SYNC_DAYS = 28;

/** The window a daily sync fetches: a few days before the newest stored day, through today. */
export function dailySyncWindow(latestDataDate: string | null, today: string): { start: string; end: string } {
  const earliest = addMonths(today, -HISTORY_MONTHS);
  let start = latestDataDate ? addDays(latestDataDate, -RESYNC_DAYS) : addDays(today, -FIRST_SYNC_DAYS);
  if (start < earliest) start = earliest;
  if (start > today) start = today;
  return { start, end: today };
}

/**
 * Whether a day's numbers may still change. Google says so with `first_incomplete_date`; without it, the last
 * three days count as fresh.
 */
export function isProvisional(date: string, firstIncompleteDate: string | null, today: string): boolean {
  return firstIncompleteDate ? date >= firstIncompleteDate : date > addDays(today, -RESYNC_DAYS);
}

/** The backfill for a plan: the standard windows, cut to the history the plan keeps (no point importing more). */
export function backfillPlan(today: string, historyDays: number): DateWindow[] {
  const cutoff = retentionCutoff(today, historyDays);
  return backfillWindows(today)
    .filter((w) => w.end >= cutoff)
    .map((w) => (w.start < cutoff ? { ...w, start: cutoff } : w));
}

/** Rows dated before this day are deleted (the plan's history length, counted back from today). */
export function retentionCutoff(today: string, historyDays: number): string {
  return addDays(today, -historyDays);
}

export type QueryDayRow = { date: string; query: string; clicks: number; impressions: number; position: number };

/**
 * Per day, keeps the plan's top `perDay` queries by impressions plus every tracked query. Ties break on clicks,
 * then alphabetically, so the same input always keeps the same rows.
 */
export function selectQueryRows<T extends QueryDayRow>(rows: T[], perDay: number, tracked: ReadonlySet<string>): T[] {
  const byDate = new Map<string, T[]>();
  for (const row of rows) {
    const day = byDate.get(row.date);
    if (day) day.push(row);
    else byDate.set(row.date, [row]);
  }
  const kept: T[] = [];
  for (const day of byDate.values()) {
    day.sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks || (a.query < b.query ? -1 : a.query > b.query ? 1 : 0));
    day.forEach((row, i) => {
      if (i < perDay || tracked.has(row.query)) kept.push(row);
    });
  }
  return kept;
}

/**
 * Splits a window into consecutive date ranges holding at most `maxRows` rows each (a day is never split), so each
 * database call stays small. Together the chunks cover every day from start to end, including days with no rows:
 * each chunk replaces its whole range.
 */
export function chunkByDate<T extends { date: string }>(rows: T[], start: string, end: string, maxRows = 5_000): { start: string; end: string; rows: T[] }[] {
  const byDate = new Map<string, T[]>();
  for (const row of rows) {
    const day = byDate.get(row.date);
    if (day) day.push(row);
    else byDate.set(row.date, [row]);
  }
  const chunks: { start: string; end: string; rows: T[] }[] = [];
  let current: { start: string; end: string; rows: T[] } | null = null;
  for (let date = start; date <= end; date = addDays(date, 1)) {
    const day = byDate.get(date) ?? [];
    if (current && current.rows.length > 0 && current.rows.length + day.length > maxRows) {
      chunks.push(current);
      current = null;
    }
    current ??= { start: date, end: date, rows: [] };
    current.end = date;
    current.rows.push(...day);
  }
  if (current) chunks.push(current);
  return chunks;
}

export const MAX_ATTEMPTS = 5;

/** Exponential backoff after a failed attempt: 2, 4, 8, 16 minutes. Null once attempts are used up. */
export function retryDelayMinutes(attempts: number): number | null {
  return attempts < MAX_ATTEMPTS ? 2 ** attempts : null;
}
