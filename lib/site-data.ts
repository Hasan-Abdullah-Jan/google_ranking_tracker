import "server-only";
import { DEMO_SITE, getDailyPerformance, getKeywords } from "@/lib/demo/data";
import { eachDay } from "@/lib/dates";
import { densify, summarize, type DailyRow, type Totals } from "@/lib/metrics";
import type { SiteWithData } from "@/lib/site-page";
import { createClient } from "@/lib/supabase/server";

/**
 * Dashboard data, one interface for the demo (generated) and real sites (Supabase, RLS-scoped). Period totals
 * come from the SQL functions, which implement blueprint §6: CTR = Σclicks/Σimpressions, position weighted
 * by impressions.
 */

/** One row per day from start to end (days without impressions are zeros), capped at the site's newest data. */
export async function getDaily(site: SiteWithData, start: string, end: string): Promise<DailyRow[]> {
  const last = end > site.latestDataDate ? site.latestDataDate : end;
  if (site.isDemo) return getDailyPerformance(DEMO_SITE, start, last);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("search_performance")
    .select("date, clicks, impressions, position, provisional")
    .eq("website_id", site.id)
    .gte("date", start)
    .lte("date", last)
    .order("date")
    .limit(1000);
  if (error) throw new Error(`Could not load daily performance: ${error.message}`);
  return densify(data ?? [], start <= last ? eachDay(start, last) : []);
}

/** Totals for a period, from get_overview. */
export async function getTotals(site: SiteWithData, start: string, end: string): Promise<Totals> {
  if (site.isDemo) return summarize(getDailyPerformance(DEMO_SITE, start, end));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_overview", { p_website: site.id, p_start: start, p_end: end }).maybeSingle();
  if (error) throw new Error(`Could not load totals: ${error.message}`);
  return {
    clicks: Number(data?.clicks ?? 0),
    impressions: Number(data?.impressions ?? 0),
    ctr: data?.ctr == null ? null : Number(data.ctr),
    position: data?.avg_position == null ? null : Number(data.avg_position),
  };
}

/** First day with stored data: a comparison is shown only when its period is fully covered. */
export async function getDataStart(site: SiteWithData): Promise<string | null> {
  if (site.isDemo) return getDailyPerformance(DEMO_SITE, "2000-01-01", DEMO_SITE.latestDataDate)[0]?.date ?? null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_data_start", { p_website: site.id });
  if (error) throw new Error(`Could not load data start: ${error.message}`);
  return data ?? null;
}

export type Mover = { id: number; query: string; clicks: number; clicksChange: number; isBranded: boolean };

/** The searches whose clicks changed most between the two periods: gainers and losers, biggest first. */
export async function getMovers(
  site: SiteWithData,
  current: { start: string; end: string },
  comparison: { start: string; end: string },
  limit = 5,
): Promise<{ up: Mover[]; down: Mover[] }> {
  let rows: Mover[];
  if (site.isDemo) {
    rows = getKeywords().map((k) => ({ id: k.id, query: k.query, clicks: k.clicks, clicksChange: k.clicksChange, isBranded: k.isBranded }));
  } else {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_movers", {
      p_website: site.id,
      p_start: current.start,
      p_end: current.end,
      p_prev_start: comparison.start,
      p_prev_end: comparison.end,
      p_limit: limit,
    });
    if (error) throw new Error(`Could not load movers: ${error.message}`);
    rows = (data ?? []).map((r) => ({ id: Number(r.keyword_id), query: r.query, clicks: Number(r.clicks), clicksChange: Number(r.clicks_change), isBranded: r.is_branded }));
  }
  return {
    up: rows.filter((r) => r.clicksChange > 0).sort((a, b) => b.clicksChange - a.clicksChange).slice(0, limit),
    down: rows.filter((r) => r.clicksChange < 0).sort((a, b) => a.clicksChange - b.clicksChange).slice(0, limit),
  };
}
