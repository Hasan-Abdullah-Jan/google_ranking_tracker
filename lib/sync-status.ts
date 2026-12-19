import "server-only";
import { createClient } from "@/lib/supabase/server";

export type SyncStatus = {
  /** History import windows: all of them, finished, given up on, and still queued or running. */
  total: number;
  done: number;
  failed: number;
  active: number;
  /** Google access was removed, so failed windows need a reconnect, not a retry. */
  needsReconnect: boolean;
  latestDataDate: string | null;
  backfillDone: boolean;
};

/** Import progress for one of the viewer's websites (RLS-scoped). Null when it isn't theirs. */
export async function getSyncStatus(siteId: string): Promise<SyncStatus | null> {
  const supabase = await createClient();
  const [{ data: website }, { data: jobs, error }] = await Promise.all([
    supabase.from("websites").select("latest_data_date, backfill_done").eq("id", siteId).maybeSingle(),
    supabase.from("sync_jobs").select("status, last_error").eq("website_id", siteId).eq("kind", "backfill"),
  ]);
  if (!website) return null;
  if (error) throw new Error(`Could not load sync progress: ${error.message}`);
  const rows = jobs ?? [];
  const failed = rows.filter((j) => j.status === "failed");
  return {
    total: rows.length,
    done: rows.filter((j) => j.status === "done").length,
    failed: failed.length,
    active: rows.filter((j) => j.status === "queued" || j.status === "running").length,
    needsReconnect: failed.some((j) => /TokenRevoked|No Google connection/.test(j.last_error ?? "")),
    latestDataDate: website.latest_data_date,
    backfillDone: website.backfill_done,
  };
}
