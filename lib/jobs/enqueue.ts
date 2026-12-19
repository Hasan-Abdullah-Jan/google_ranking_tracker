import "server-only";
import { backfillWindows, pacificToday } from "@/lib/gsc-dates";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Queues a new website's history import: the recent window first (runs immediately), then each month,
 * staggered a few seconds apart so the recent data lands first. Safe to call twice: the partial unique index
 * on active jobs rejects duplicates.
 */
export async function enqueueBackfill(websiteId: string, now: Date = new Date()): Promise<number> {
  const windows = backfillWindows(pacificToday(now));
  const rows = windows.map((w, i) => ({
    website_id: websiteId,
    kind: "backfill" as const,
    dedupe_key: w.key,
    payload: { start: w.start, end: w.end },
    run_after: new Date(now.getTime() + (i === 0 ? 0 : 5_000 + i * 1_000)).toISOString(),
  }));
  const { error } = await createAdminClient().from("sync_jobs").insert(rows);
  if (error && error.code !== "23505") throw new Error(`Could not queue the history import: ${error.message}`);
  return rows.length;
}
