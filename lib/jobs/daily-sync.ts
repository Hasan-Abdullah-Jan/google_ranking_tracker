import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadSyncContext, refreshWebsiteDates, syncWindow } from "./context";
import { dailySyncWindow, retentionCutoff } from "./plan";
import type { Job } from "./types";

/**
 * Job: daily_sync (blueprint §5.3). Re-fetches the last few days (fresh data keeps changing) through today,
 * then drops history older than the plan keeps (D) and updates the website's dates (E).
 */
export async function runDailySync(job: Job, today: string): Promise<string> {
  const ctx = await loadSyncContext(job.website_id, today);
  const { start, end } = dailySyncWindow(ctx.website.latestDataDate, today);
  const result = await syncWindow(ctx, start, end);

  const { error } = await createAdminClient().rpc("purge_history", {
    p_website: job.website_id,
    p_before: retentionCutoff(today, ctx.plan.historyDays),
  });
  if (error) throw new Error(`purge_history failed: ${error.message}`);
  await refreshWebsiteDates(job.website_id);
  return `${start}…${end}: ${result.days} days, ${result.queryRows} query rows, ${result.pageRows} page rows`;
}
