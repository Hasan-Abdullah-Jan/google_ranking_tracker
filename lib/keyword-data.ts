import "server-only";
import { getKeywords } from "@/lib/demo/data";
import { demoKeywordDaily, demoKeywordList } from "@/lib/demo/keywords";
import { getUser } from "@/lib/auth";
import { eachDay } from "@/lib/dates";
import type { KeywordList } from "@/lib/keyword-types";
import type { KeywordParams, KeywordTab } from "@/lib/keywords";
import { densify, type DailyRow } from "@/lib/metrics";
import { getPlan } from "@/lib/onboarding";
import { PLANS } from "@/lib/plans";
import type { SiteWithData } from "@/lib/site-page";
import { createClient } from "@/lib/supabase/server";

/** Keywords and pages for the table and the CSV export: filtered, sorted and paged by the database. */
export async function listKeywords(
  site: SiteWithData,
  params: KeywordParams,
  current: { start: string; end: string },
  comparison: { start: string; end: string },
  opts: { limit: number; offset: number; sparkStart: string | null },
): Promise<KeywordList> {
  if (site.isDemo) return demoKeywordList(params, current, comparison, opts);

  const supabase = await createClient();
  const common = {
    p_website: site.id,
    p_start: current.start,
    p_end: current.end,
    p_prev_start: comparison.start,
    p_prev_end: comparison.end,
    p_position: params.pos ?? undefined,
    p_search: params.q ?? undefined,
    p_desc: params.dir === "desc",
    p_limit: opts.limit,
    p_offset: opts.offset,
    p_spark_start: opts.sparkStart ?? undefined,
  };

  if (params.tab === "pages") {
    const { data, error } = await supabase.rpc("get_pages", { ...common, p_sort: params.sort === "label" ? "url" : params.sort });
    if (error) throw new Error(`Could not load pages: ${error.message}`);
    return {
      total: Number(data?.[0]?.total_count ?? 0),
      rows: (data ?? []).map((r) => ({
        id: String(r.page_id),
        label: r.url,
        isTracked: null,
        isBranded: null,
        clicks: Number(r.clicks),
        impressions: Number(r.impressions),
        ctr: r.ctr == null ? null : Number(r.ctr),
        position: r.avg_position == null ? null : Number(r.avg_position),
        clicksChange: Number(r.clicks_change),
        positionChange: r.position_change == null ? null : Number(r.position_change),
        spark: r.spark,
      })),
    };
  }

  const { data, error } = await supabase.rpc("get_keywords", {
    ...common,
    p_sort: params.sort === "label" ? "query" : params.sort,
    p_tracked_only: params.tracked,
    p_branded: params.brand === "all" ? undefined : params.brand === "branded",
  });
  if (error) throw new Error(`Could not load keywords: ${error.message}`);
  return {
    total: Number(data?.[0]?.total_count ?? 0),
    rows: (data ?? []).map((r) => ({
      id: String(r.keyword_id),
      label: r.query,
      isTracked: r.is_tracked,
      isBranded: r.is_branded,
      clicks: Number(r.clicks),
      impressions: Number(r.impressions),
      ctr: r.ctr == null ? null : Number(r.ctr),
      position: r.avg_position == null ? null : Number(r.avg_position),
      clicksChange: Number(r.clicks_change),
      positionChange: r.position_change == null ? null : Number(r.position_change),
      spark: r.spark,
    })),
  };
}

/** One query's or page's days for the row drawer (every day, zeros where Google had none). Null if not found. */
export async function keywordDaily(site: SiteWithData, tab: KeywordTab, id: string, start: string, end: string): Promise<DailyRow[] | null> {
  if (site.isDemo) return demoKeywordDaily(tab, id, start, end);
  if (!/^\d{1,18}$/.test(id)) return null;

  const supabase = await createClient();
  // RLS scopes both reads to the viewer's own sites; the website filter also stops ids from another site.
  const table = tab === "queries" ? "keywords" : "website_pages";
  const { data: owner } = await supabase.from(table).select("id").eq("id", Number(id)).eq("website_id", site.id).maybeSingle();
  if (!owner) return null;

  const query =
    tab === "queries"
      ? supabase.from("keyword_performance").select("date, clicks, impressions, position").eq("keyword_id", Number(id))
      : supabase.from("page_performance").select("date, clicks, impressions, position").eq("page_id", Number(id));
  const { data, error } = await query.eq("website_id", site.id).gte("date", start).lte("date", end).order("date").limit(1000);
  if (error) throw new Error(`Could not load daily data: ${error.message}`);
  const final = site.finalDataDate;
  return densify(data ?? [], eachDay(start, end)).map((d) => ({ ...d, provisional: final !== null && d.date > final }));
}

/** How many keywords the site tracks, against the plan's limit (null for the demo). */
export async function trackedUsage(site: SiteWithData): Promise<{ used: number; limit: number | null }> {
  if (site.isDemo) return { used: getKeywords().filter((k) => k.isTracked).length, limit: null };
  const supabase = await createClient();
  const user = await getUser();
  const [{ count, error }, plan] = await Promise.all([
    supabase.from("keywords").select("id", { count: "exact", head: true }).eq("website_id", site.id).eq("is_tracked", true),
    user ? getPlan(user.id) : Promise.resolve("free" as const),
  ]);
  if (error) throw new Error(`Could not count tracked keywords: ${error.message}`);
  return { used: count ?? 0, limit: PLANS[plan].trackedKeywords };
}
