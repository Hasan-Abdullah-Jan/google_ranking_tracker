import "server-only";
import { isBranded } from "@/lib/brand";
import { getAccessToken } from "@/lib/google/connections";
import { searchAnalytics } from "@/lib/google/gsc";
import { getPlan } from "@/lib/onboarding";
import { PLANS, type PlanLimits } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { chunkByDate, isProvisional, selectQueryRows, type QueryDayRow } from "./plan";

/** A job that must not be retried: retrying can't help (access removed, site gone, unknown job kind). */
export class PermanentJobError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentJobError";
  }
}

export type SyncWebsite = {
  id: string;
  userId: string;
  siteUrl: string;
  brandTerms: string[];
  latestDataDate: string | null;
};

export type SyncContext = { website: SyncWebsite; accessToken: string; plan: PlanLimits; today: string };

/** Everything a sync job needs: the website, a fresh access token for its Google connection, and the plan. */
export async function loadSyncContext(websiteId: string, today: string): Promise<SyncContext> {
  const admin = createAdminClient();
  const { data: w, error } = await admin
    .from("websites")
    .select("id, user_id, connection_id, gsc_site_url, brand_terms, latest_data_date")
    .eq("id", websiteId)
    .maybeSingle();
  if (error) throw new Error(`Could not load website: ${error.message}`);
  if (!w) throw new PermanentJobError("Website no longer exists");
  if (!w.connection_id) throw new PermanentJobError("No Google connection: the user disconnected Google");

  const [accessToken, planId] = await Promise.all([getAccessToken(w.connection_id), getPlan(w.user_id)]);
  return {
    website: { id: w.id, userId: w.user_id, siteUrl: w.gsc_site_url, brandTerms: w.brand_terms, latestDataDate: w.latest_data_date },
    accessToken,
    plan: PLANS[planId],
    today,
  };
}

export type WindowResult = { days: number; queryRows: number; pageRows: number };

/**
 * Steps A–C of blueprint §5.3 for one date window: site totals, top queries (plus tracked ones) and pages,
 * each replaced window-wide in the database so re-running changes nothing.
 */
export async function syncWindow(ctx: SyncContext, start: string, end: string): Promise<WindowResult> {
  const admin = createAdminClient();
  const { website, accessToken, plan, today } = ctx;
  const query = (dimensions: ("date" | "query" | "page")[]) => searchAnalytics(accessToken, website.siteUrl, { startDate: start, endDate: end, dimensions });

  const [totals, queries, pages, tracked] = await Promise.all([
    query(["date"]),
    query(["date", "query"]),
    query(["date", "page"]),
    admin.from("keywords").select("query").eq("website_id", website.id).eq("is_tracked", true),
  ]);
  if (tracked.error) throw new Error(`Could not load tracked keywords: ${tracked.error.message}`);

  // A: headline numbers per day. Fresh days are flagged and re-fetched on later syncs.
  const totalRows = totals.rows.map((r) => ({
    date: r.keys[0],
    clicks: r.clicks,
    impressions: r.impressions,
    position: r.position,
    provisional: isProvisional(r.keys[0], totals.firstIncompleteDate, today),
  }));
  await rpc("sync_site_totals", { p_website: website.id, p_start: start, p_end: end, p_rows: totalRows });

  // B: the plan's top N queries per day, every tracked query, and whether each is a brand search.
  const queryRows: QueryDayRow[] = queries.rows.map((r) => ({ date: r.keys[0], query: r.keys[1], clicks: r.clicks, impressions: r.impressions, position: r.position }));
  const kept = selectQueryRows(queryRows, plan.queriesPerDay, new Set(tracked.data.map((k) => k.query)));
  const brandCache = new Map<string, boolean>();
  const branded = (query: string) => {
    let b = brandCache.get(query);
    if (b === undefined) brandCache.set(query, (b = isBranded(query, website.brandTerms)));
    return b;
  };
  for (const chunk of chunkByDate(kept, start, end)) {
    const rows = chunk.rows.map((r) => ({ ...r, branded: branded(r.query) }));
    await rpc("sync_query_performance", { p_website: website.id, p_start: chunk.start, p_end: chunk.end, p_rows: rows });
  }

  // C: pages per day.
  const pageRows = pages.rows.map((r) => ({ date: r.keys[0], page: r.keys[1], clicks: r.clicks, impressions: r.impressions, position: r.position }));
  for (const chunk of chunkByDate(pageRows, start, end)) {
    await rpc("sync_page_performance", { p_website: website.id, p_start: chunk.start, p_end: chunk.end, p_rows: chunk.rows });
  }

  return { days: totalRows.length, queryRows: kept.length, pageRows: pageRows.length };
}

type WindowFn = "sync_site_totals" | "sync_query_performance" | "sync_page_performance";

async function rpc(fn: WindowFn, args: { p_website: string; p_start: string; p_end: string; p_rows: Json }) {
  const { error } = await createAdminClient().rpc(fn, args);
  if (error) throw new Error(`${fn} failed: ${error.message}`);
}

/** Step E: the newest stored day, the newest final day, and the sync time. */
export async function refreshWebsiteDates(websiteId: string) {
  const { error } = await createAdminClient().rpc("refresh_website_dates", { p_website: websiteId });
  if (error) throw new Error(`refresh_website_dates failed: ${error.message}`);
}
