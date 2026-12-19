import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { loginUrl, safeNext } from "@/lib/auth-paths";
import { relinkOrphanedWebsites, saveConnection } from "@/lib/google/connections";
import { FIXTURE_GOOGLE_EMAIL, FIXTURE_REFRESH_TOKEN, googleOAuthConfigured, gscFixturesEnabled } from "@/lib/google/mode";
import { SCOPES, buildAuthUrl } from "@/lib/google/oauth";
import { STATE_COOKIE, STATE_COOKIE_OPTIONS, newState, serializeState } from "@/lib/google/state-cookie";
import { appOrigin } from "@/lib/origin";

/**
 * Starts "Connect Google Search Console" (blueprint §4.2): random state in a cookie, then Google's consent screen.
 * `?next=/settings` returns there afterwards (used by Reconnect).
 */
export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get("next"), "/onboarding");
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL(loginUrl(next), request.url));

  if (gscFixturesEnabled()) {
    // Fixture mode: skip Google and attach the sample Search Console account.
    const id = await saveConnection({ userId: user.id, email: FIXTURE_GOOGLE_EMAIL, scopes: [...SCOPES], refreshToken: FIXTURE_REFRESH_TOKEN });
    await relinkOrphanedWebsites(user.id, id);
    return NextResponse.redirect(new URL(next, request.url));
  }
  if (!googleOAuthConfigured()) {
    const url = new URL(next, request.url);
    url.searchParams.set("error", "google_not_configured");
    return NextResponse.redirect(url);
  }

  const state = newState();
  const authUrl = buildAuthUrl({ redirectUri: `${await appOrigin()}/api/google/callback`, state });
  const response = NextResponse.redirect(authUrl);
  response.cookies.set(STATE_COOKIE, serializeState(state, next), STATE_COOKIE_OPTIONS);
  return response;
}
