import "server-only";
import { cache } from "react";
import { getUser } from "@/lib/auth";
import { DEMO_SITE } from "@/lib/demo/data";
import { createClient } from "@/lib/supabase/server";
import type { Site } from "@/lib/site-types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type WebsiteRow = {
  id: string;
  name: string;
  domain: string;
  latest_data_date: string | null;
  final_data_date: string | null;
  last_synced_at: string | null;
};

function toSite(row: WebsiteRow): Site {
  return {
    id: row.id,
    name: row.name,
    domain: row.domain,
    latestDataDate: row.latest_data_date,
    finalDataDate: row.final_data_date,
    lastSyncedAt: row.last_synced_at,
    isDemo: false,
  };
}

const COLUMNS = "id, name, domain, latest_data_date, final_data_date, last_synced_at";

/** The signed-in user's websites (RLS scopes the query), oldest first. Empty when signed out. */
export const listMySites = cache(async (): Promise<Site[]> => {
  if (!(await getUser())) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("websites").select(COLUMNS).order("created_at");
  if (error) throw new Error(`Could not load websites: ${error.message}`);
  return (data ?? []).map(toSite);
});

/** A site the viewer may open: the public demo, or one of their own. Null means "not found". */
export const getSiteForViewer = cache(async (id: string): Promise<Site | null> => {
  if (id === DEMO_SITE.id) return DEMO_SITE;
  if (!UUID.test(id) || !(await getUser())) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("websites").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(`Could not load website: ${error.message}`);
  return data ? toSite(data) : null;
});
