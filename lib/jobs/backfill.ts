import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadSyncContext, PermanentJobError, refreshWebsiteDates, syncWindow } from "./context";
import type { Job } from "./types";

/**
 * Job: backfill (blueprint §5.2). Imports one window of history (`payload.start`–`payload.end`). The last window
 * to finish marks the website's history as complete.
 */
export async function runBackfill(job: Job, today: string): Promise<string> {
  const { start, end } = (job.payload ?? {}) as { start?: string; end?: string };
  if (!start || !end) throw new PermanentJobError("Backfill job without a date window");

  const ctx = await loadSyncContext(job.website_id, today);
  const result = await syncWindow(ctx, start, end);
  await refreshWebsiteDates(job.website_id);

  const admin = createAdminClient();
  const { count, error } = await admin
    .from("sync_jobs")
    .select("id", { count: "exact", head: true })
    .eq("website_id", job.website_id)
    .eq("kind", "backfill")
    .in("status", ["queued", "running"])
    .neq("id", job.id);
  if (error) throw new Error(`Could not check backfill progress: ${error.message}`);
  if (count === 0) {
    await admin.from("websites").update({ backfill_done: true }).eq("id", job.website_id);
    // Prompts 6–7 add: enqueue `recommendations` and `audit` here.
  }
  return `${start}…${end}: ${result.days} days, ${result.queryRows} query rows, ${result.pageRows} page rows`;
}
