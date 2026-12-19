import "server-only";
import { GscError } from "@/lib/google/gsc";
import { TokenRevokedError } from "@/lib/google/oauth";
import { pacificToday } from "@/lib/gsc-dates";
import { createAdminClient } from "@/lib/supabase/admin";
import { runBackfill } from "./backfill";
import { PermanentJobError } from "./context";
import { runDailySync } from "./daily-sync";
import { retryDelayMinutes } from "./plan";
import type { Job, JobKind } from "./types";

/**
 * The queue worker (blueprint §5.1). Claims a few runnable jobs at a time, runs them concurrently, and records
 * the outcome: done; queued again with exponential backoff; or failed for good when retrying can't help.
 */

type Handler = (job: Job, today: string) => Promise<string>;

const HANDLERS: Partial<Record<JobKind, Handler>> = {
  backfill: runBackfill,
  daily_sync: runDailySync,
  // audit, pagespeed, inspect_urls, recommendations, weekly_report: Prompts 6–9.
};

export type RunSummary = { claimed: number; done: number; retried: number; failed: number; ms: number };

export type RunOptions = {
  /** Wall-clock budget for the whole run (the route's maxDuration is 60 s). */
  budgetMs?: number;
  /** Time a job may take; no new batch is claimed unless it can finish inside the budget. */
  jobAllowanceMs?: number;
  batchSize?: number;
};

export async function runQueue({ budgetMs = 45_000, jobAllowanceMs = 25_000, batchSize = 3 }: RunOptions = {}): Promise<RunSummary> {
  const started = Date.now();
  const summary: RunSummary = { claimed: 0, done: 0, retried: 0, failed: 0, ms: 0 };
  const admin = createAdminClient();

  while (Date.now() - started + jobAllowanceMs <= budgetMs) {
    const { data: jobs, error } = await admin.rpc("claim_jobs", { p_limit: batchSize });
    if (error) throw new Error(`claim_jobs failed: ${error.message}`);
    if (!jobs?.length) break;
    summary.claimed += jobs.length;
    const outcomes = await Promise.all(jobs.map(runJob));
    for (const outcome of outcomes) summary[outcome] += 1;
  }
  summary.ms = Date.now() - started;
  return summary;
}

async function runJob(job: Job): Promise<"done" | "retried" | "failed"> {
  const admin = createAdminClient();
  try {
    const handler = HANDLERS[job.kind];
    if (!handler) throw new PermanentJobError(`No handler for "${job.kind}" jobs yet`);
    const note = await handler(job, pacificToday());
    await admin.from("sync_jobs").update({ status: "done", locked_at: null, last_error: null }).eq("id", job.id);
    console.info(`job ${job.id} ${job.kind} done: ${note}`);
    return "done";
  } catch (err) {
    const message = (err instanceof Error ? `${err.name}: ${err.message}` : String(err)).slice(0, 1000);
    const delay = isPermanent(err) ? null : retryDelayMinutes(job.attempts);
    if (delay === null) {
      await admin.from("sync_jobs").update({ status: "failed", locked_at: null, last_error: message }).eq("id", job.id);
      console.error(`job ${job.id} ${job.kind} failed: ${message}`);
      return "failed";
    }
    const runAfter = new Date(Date.now() + delay * 60_000).toISOString();
    await admin.from("sync_jobs").update({ status: "queued", locked_at: null, last_error: message, run_after: runAfter }).eq("id", job.id);
    console.warn(`job ${job.id} ${job.kind} retry in ${delay} min: ${message}`);
    return "retried";
  }
}

/**
 * Retrying can't help when access was revoked (blueprint §4.4: don't retry, ask the user to reconnect), the job
 * is malformed, or Google refuses the request itself (4xx other than 429, e.g. the property was removed).
 */
function isPermanent(err: unknown): boolean {
  return err instanceof PermanentJobError || err instanceof TokenRevokedError || (err instanceof GscError && err.status < 500 && err.status !== 429);
}
