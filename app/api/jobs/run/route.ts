import { createHash, timingSafeEqual } from "node:crypto";
import { runQueue } from "@/lib/jobs/runner";

/** Queue worker, called by pg_cron every 2 minutes when runnable jobs exist (blueprint §5.1, supabase/cron.sql). */
export const maxDuration = 60;

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  if (!authorized(request.headers.get("authorization"), secret)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const summary = await runQueue();
  return Response.json(summary);
}

/** Constant-time check of `Bearer <secret>`. Hashing first makes both sides the same length. */
function authorized(header: string | null, secret: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(header ?? ""), digest(`Bearer ${secret}`));
}
