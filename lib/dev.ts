import { gscFixturesEnabled } from "@/lib/google/mode";

/**
 * Developer conveniences (the "Run queue now" button): on in `next dev`, and in fixture-mode builds used by the
 * e2e tests. Never on Vercel production, where pg_cron drains the queue.
 */
export function devToolsEnabled(): boolean {
  return process.env.VERCEL_ENV !== "production" && (process.env.NODE_ENV !== "production" || gscFixturesEnabled());
}
