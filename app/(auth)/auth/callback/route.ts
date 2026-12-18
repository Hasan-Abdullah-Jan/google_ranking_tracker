import { NextResponse, type NextRequest } from "next/server";
import { supabasePublicEnv } from "@/lib/env";
import { safeNext } from "@/lib/auth-paths";
import { homePathFor } from "@/lib/home-path";
import { createClient } from "@/lib/supabase/server";

/** Google sign-in returns here with `?code=` (PKCE). Exchange it for a session, then continue. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"), "");

  if (searchParams.get("error")) return NextResponse.redirect(new URL("/login?error=oauth_cancelled", request.url));
  if (!code) return NextResponse.redirect(new URL("/login?error=link_invalid", request.url));

  if (!supabasePublicEnv()) return NextResponse.redirect(new URL("/login?error=link_invalid", request.url));
  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?error=oauth_failed", request.url));
  return NextResponse.redirect(new URL(next || (await homePathFor(supabase)), request.url));
}
