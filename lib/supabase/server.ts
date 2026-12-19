import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { requireSupabasePublicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers, acting as the signed-in user
 * (RLS applies). Reads cookies, so callers must render inside <Suspense> under Cache Components.
 */
export async function createClient() {
  const { url, key } = requireSupabasePublicEnv();
  const cookieStore = await cookies();
  // supabase-js checks token expiry with Date.now(); io() tells Next that request-time work follows, so
  // prerendering (including instant-navigation validation) stops here instead of capturing a timestamp.
  await io();
  return createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server Components can't set cookies. That's fine: proxy.ts refreshes the session on every request.
        }
      },
    },
  });
}
