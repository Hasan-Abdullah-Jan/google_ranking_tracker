/**
 * Client-side helpers for already-fetched daily rows. Period totals in production come from the SQL
 * functions get_overview / get_keywords (blueprint §6). These helpers only shape rows for charts and the demo.
 */

export type DailyRow = {
  date: string;
  clicks: number;
  impressions: number;
  /** Search Console average position for the day. */
  position: number;
  /** Fresh data that Google may still revise (blueprint §4.4). */
  provisional?: boolean;
};

export type Totals = { clicks: number; impressions: number; ctr: number | null; position: number | null };

/** Same math as get_overview: CTR = Σclicks/Σimpressions; position weighted by impressions. */
export function summarize(rows: DailyRow[]): Totals {
  let clicks = 0;
  let impressions = 0;
  let weighted = 0;
  for (const r of rows) {
    clicks += r.clicks;
    impressions += r.impressions;
    weighted += r.position * r.impressions;
  }
  return {
    clicks,
    impressions,
    ctr: impressions ? clicks / impressions : null,
    position: impressions ? weighted / impressions : null,
  };
}

/**
 * Fills days without a row (no impressions at all) with zeros, so a period has one row per day and
 * comparison periods line up day by day.
 */
export function densify(rows: DailyRow[], days: string[]): DailyRow[] {
  const byDate = new Map(rows.map((r) => [r.date, r]));
  return days.map((date) => byDate.get(date) ?? { date, clicks: 0, impressions: 0, position: 0 });
}

export type ChartMetric = "clicks" | "impressions" | "ctr" | "position";

export function metricValue(row: DailyRow, metric: ChartMetric): number | null {
  if (metric === "ctr") return row.impressions ? row.clicks / row.impressions : null;
  // A day without impressions has no position: leave a gap rather than plotting 0 (which would read as "rank 1").
  if (metric === "position") return row.impressions ? row.position : null;
  return row[metric];
}

export type ChartPoint = {
  date: string;
  /** Finalized value: drawn solid. */
  final: number | null;
  /** Provisional value: drawn dashed. Also set on the last final point so the two lines join. */
  fresh: number | null;
  /** Same day-offset in the comparison period. */
  previous: number | null;
  previousDate: string | null;
  provisional: boolean;
};

/**
 * Builds chart points for one metric. The comparison period is aligned by position (day 1 with day 1),
 * which is why ranges are whole weeks: Mondays line up with Mondays.
 */
export function buildChartPoints(current: DailyRow[], previous: DailyRow[], metric: ChartMetric): ChartPoint[] {
  return current.map((row, i) => {
    const value = metricValue(row, metric);
    const nextIsProvisional = current[i + 1]?.provisional === true;
    const prev = previous[i];
    return {
      date: row.date,
      final: row.provisional ? null : value,
      fresh: row.provisional || nextIsProvisional ? value : null,
      previous: prev ? metricValue(prev, metric) : null,
      previousDate: prev?.date ?? null,
      provisional: row.provisional === true,
    };
  });
}
