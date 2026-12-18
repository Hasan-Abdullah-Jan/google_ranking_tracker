import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabasePublicEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";
import { isAuthPage, isProtectedPath, loginUrl } from "@/lib/auth-paths";
import { homePathFor } from "@/lib/home-path";

/**
 * Runs before every page request:
 * 1. Refreshes the Supabase session so Server Components always see a valid token (they can't set cookies).
 * 2. Optimistic routing: signed-out visitors on app pages go to /login; signed-in users skip /login and /signup.
 * This is a first gate only. Pages re-check the user through lib/auth.ts, and RLS guards every row.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  let response = NextResponse.next({ request });
  let signedIn = false;
  let home = async () => "/onboarding";

  const env = supabasePublicEnv();
  if (env) {
    const supabase = createServerClient<Database>(env.url, env.key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        },
      },
    });
    // getClaims() validates the JWT (and refreshes it when needed). Don't put code between client creation and this call.
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims?.sub);
    home = () => homePathFor(supabase);
  }

  const redirectTo = (path: string) => {
    const redirect = NextResponse.redirect(new URL(path, request.url));
    // Keep any refreshed session cookies on the redirect.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  };

  if (!signedIn && isProtectedPath(pathname)) return redirectTo(loginUrl(pathname + search));
  if (signedIn && isAuthPage(pathname)) return redirectTo(await home());
  return response;
}

export const config = {
  // Skip static assets, images, and machine endpoints that authenticate in other ways.
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico|robots.txt|sitemap.xml|api/jobs|api/billing|.*\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico)$).*)"],
};
