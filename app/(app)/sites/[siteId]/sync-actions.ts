"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { devToolsEnabled } from "@/lib/dev";
import { runQueue, type RunSummary } from "@/lib/jobs/runner";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Dev only: drains the queue now instead of waiting for pg_cron (which isn't running locally). */
export async function runQueueNow(): Promise<RunSummary> {
  await requireUser("/app");
  if (!devToolsEnabled()) throw new Error("Not available");
  const summary = await runQueue({ budgetMs: 50_000 });
  refresh();
  return summary;
}

/** Puts a site's failed history windows back in the queue (after Google was reconnected, say). */
export async function retryImport(siteId: string): Promise<void> {
  await requireUser("/app");
  const id = z.uuid().parse(siteId);
  const supabase = await createClient();
  const { data: website } = await supabase.from("websites").select("id").eq("id", id).maybeSingle(); // RLS: theirs only
  if (!website) return;
  await createAdminClient()
    .from("sync_jobs")
    .update({ status: "queued", attempts: 0, run_after: new Date().toISOString(), last_error: null })
    .eq("website_id", website.id)
    .eq("kind", "backfill")
    .eq("status", "failed");
  refresh();
}
