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

export type ChartMetric = "clicks" | "impressions" | "ctr" | "position";

export function metricValue(row: DailyRow, metric: ChartMetric): number | null {
  if (metric === "ctr") return row.impressions ? row.clicks / row.impressions : null;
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
