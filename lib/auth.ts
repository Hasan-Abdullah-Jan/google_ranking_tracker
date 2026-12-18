import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { loginUrl } from "@/lib/auth-paths";
import { homePathFor } from "@/lib/home-path";

/**
 * Data Access Layer for identity. Every server read of "who is this?" goes through here.
 * Reads cookies, so call only inside <Suspense> (Cache Components).
 */

export type CurrentUser = { id: string; email: string | null; name: string | null };

/** The signed-in user, or null. Deduplicated per request. */
export const getUser = cache(async (): Promise<CurrentUser | null> => {
  if (!supabasePublicEnv()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    name: typeof meta.full_name === "string" && meta.full_name ? meta.full_name : null,
  };
});

/** The signed-in user, or a redirect to /login that comes back to `returnTo` afterwards. */
export async function requireUser(returnTo?: string): Promise<CurrentUser> {
  const user = await getUser();
  if (!user) redirect(loginUrl(returnTo));
  return user;
}

/** Where a signed-in user lands: their first website's page, or onboarding when they have none. */
export async function getHomePath(segment = "overview"): Promise<string> {
  return homePathFor(await createClient(), segment);
}
