import "server-only";
import { createClient } from "@supabase/supabase-js";
import { requireSupabasePublicEnv, requireSupabaseSecretKey } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Supabase client with the SECRET key: bypasses RLS. Use only in jobs, webhooks and route handlers that
 * have already checked who is calling. Never import from a Client Component.
 */
export function createAdminClient() {
  const { url } = requireSupabasePublicEnv();
  return createClient<Database>(url, requireSupabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
