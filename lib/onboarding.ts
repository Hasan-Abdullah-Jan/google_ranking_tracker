import "server-only";
import { getAccessToken } from "@/lib/google/connections";
import { listSites, searchAnalytics } from "@/lib/google/gsc";
import { TokenRevokedError } from "@/lib/google/oauth";
import { usableSites, type GscSite } from "@/lib/google/sites";
import { addDays } from "@/lib/dates";
import { pacificToday } from "@/lib/gsc-dates";
import { PLANS, isPlanId, type PlanId } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type Connection = { id: string; email: string; status: "active" | "revoked" | "error"; createdAt: string };

/** The signed-in user's Google connections (RLS-scoped). */
export async function listConnections(): Promise<Connection[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("google_connections").select("id, google_email, status, created_at").order("created_at");
  if (error) throw new Error(`Could not load Google connections: ${error.message}`);
  return (data ?? []).map((c) => ({ id: c.id, email: c.google_email, status: c.status as Connection["status"], createdAt: c.created_at }));
}

export type ConnectionProperties = {
  connection: Connection;
  sites: GscSite[];
  problem?: "revoked" | "failed";
};

/** Each connection's usable Search Console properties, fetched live from Google. */
export async function listPropertiesByConnection(connections: Connection[]): Promise<ConnectionProperties[]> {
  return Promise.all(
    connections.map(async (connection): Promise<ConnectionProperties> => {
      if (connection.status === "revoked") return { connection, sites: [], problem: "revoked" };
      try {
        return { connection, sites: usableSites(await listSites(await getAccessToken(connection.id))) };
      } catch (err) {
        if (err instanceof TokenRevokedError) return { connection: { ...connection, status: "revoked" }, sites: [], problem: "revoked" };
        console.error("Listing Search Console sites failed", err instanceof Error ? err.message : err);
        return { connection, sites: [], problem: "failed" };
      }
    }),
  );
}

/** The effective plan (a lapsed paid plan counts as free). Server-only function, so it goes through the admin client. */
export async function getPlan(userId: string): Promise<PlanId> {
  const { data, error } = await createAdminClient().rpc("user_plan", { p_user: userId });
  if (error) throw new Error(`Could not load plan: ${error.message}`);
  return isPlanId(data) ? data : "free";
}

export async function countWebsites(userId: string): Promise<number> {
  const { count, error } = await createAdminClient().from("websites").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if (error) throw new Error(`Could not count websites: ${error.message}`);
  return count ?? 0;
}

export async function siteLimit(userId: string): Promise<{ plan: PlanId; used: number; limit: number }> {
  const [plan, used] = await Promise.all([getPlan(userId), countWebsites(userId)]);
  return { plan, used, limit: PLANS[plan].sites };
}

export type KeywordSuggestion = { query: string; clicks: number; impressions: number; position: number };

/** Top searches of the last 28 days, live from Search Console, for the "pick keywords to track" step. */
export async function suggestKeywords(connectionId: string, siteUrl: string, limit = 25): Promise<KeywordSuggestion[]> {
  const end = addDays(pacificToday(), -1);
  const { rows } = await searchAnalytics(await getAccessToken(connectionId), siteUrl, {
    startDate: addDays(end, -27),
    endDate: end,
    dimensions: ["query"],
    rowLimit: limit,
  });
  return rows.map((r) => ({ query: r.keys[0], clicks: r.clicks, impressions: r.impressions, position: r.position }));
}

/** Search Console property URL → website id, for the user's sites already added (RLS-scoped). */
export async function addedSiteIds(): Promise<Map<string, string>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("websites").select("id, gsc_site_url");
  if (error) throw new Error(`Could not load websites: ${error.message}`);
  return new Map((data ?? []).map((w) => [w.gsc_site_url, w.id]));
}
