import "server-only";
import { pacificToday } from "@/lib/gsc-dates";
import { backfillPlan } from "./plan";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Queues a new website's history import: the recent window first (runs immediately), then each month back to
 * the plan's history limit. Safe to call twice: the partial unique index
 * on active jobs rejects duplicates.
 */
export async function enqueueBackfill(websiteId: string, historyDays: number, now: Date = new Date()): Promise<number> {
  const windows = backfillPlan(pacificToday(now), historyDays);
  const rows = windows.map((w, i) => ({
    website_id: websiteId,
    kind: "backfill" as const,
    dedupe_key: w.key,
    payload: { start: w.start, end: w.end },
    // The queue claims in run_after order: tiny offsets put the recent window first without delaying the rest.
    run_after: new Date(now.getTime() + i * 10).toISOString(),
  }));
  const { error } = await createAdminClient().from("sync_jobs").insert(rows);
  if (error && error.code !== "23505") throw new Error(`Could not queue the history import: ${error.message}`);
  return rows.length;
}
