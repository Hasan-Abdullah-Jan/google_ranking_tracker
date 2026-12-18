import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Where a signed-in user lands: their first website's page, or onboarding when they have none.
 * Takes the caller's client so it works in proxy.ts, Server Actions and Route Handlers alike.
 */
export async function homePathFor(supabase: SupabaseClient<Database>, segment = "overview"): Promise<string> {
  const { data } = await supabase.from("websites").select("id").order("created_at").limit(1).maybeSingle();
  return data ? `/sites/${data.id}/${segment}` : "/onboarding";
}
