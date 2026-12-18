import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabasePublicEnv } from "@/lib/env";
import { NEXT_COOKIE, safeNext } from "@/lib/auth-paths";
import { homePathFor } from "@/lib/home-path";
import { createClient } from "@/lib/supabase/server";

const EMAIL_TYPES: EmailOtpType[] = ["email", "magiclink", "signup", "invite", "email_change"];

/**
 * The link in sign-in emails: `/auth/confirm?token_hash=…&type=email`. Verifying a token hash (not a PKCE
 * code) works even when the email is opened in a different browser from the one that asked for it.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next") ?? request.cookies.get(NEXT_COOKIE)?.value, "");

  if (!tokenHash || !type || !EMAIL_TYPES.includes(type)) {
    return NextResponse.redirect(new URL("/login?error=link_invalid", request.url));
  }
  if (!supabasePublicEnv()) return NextResponse.redirect(new URL("/login?error=link_invalid", request.url));
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return NextResponse.redirect(new URL("/login?error=link_expired", request.url));
  const response = NextResponse.redirect(new URL(next || (await homePathFor(supabase)), request.url));
  response.cookies.delete({ name: NEXT_COOKIE, path: "/auth" });
  return response;
}
