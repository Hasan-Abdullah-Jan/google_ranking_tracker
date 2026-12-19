import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { loginUrl } from "@/lib/auth-paths";
import { NoRefreshTokenError, relinkOrphanedWebsites, saveConnection } from "@/lib/google/connections";
import { exchangeCode, hasSearchConsoleScope } from "@/lib/google/oauth";
import { STATE_COOKIE, STATE_COOKIE_OPTIONS, checkState } from "@/lib/google/state-cookie";
import { appOrigin } from "@/lib/origin";

/** Google sends the user back here with `?code=&state=` (or `?error=`). Stores the connection, then continues. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const checked = checkState(request.cookies.get(STATE_COOKIE)?.value, searchParams.get("state"));
  const next = checked?.next ?? "/onboarding";

  const finish = (path: string, error?: string) => {
    const url = new URL(path, request.url);
    if (error) url.searchParams.set("error", error);
    const response = NextResponse.redirect(url);
    response.cookies.set(STATE_COOKIE, "", { ...STATE_COOKIE_OPTIONS, maxAge: 0 });
    return response;
  };

  const user = await getUser();
  if (!user) return finish(loginUrl(next));
  if (!checked) return finish(next, "google_state");
  if (searchParams.get("error")) return finish(next, "google_denied");
  const code = searchParams.get("code");
  if (!code) return finish(next, "google_failed");

  try {
    const tokens = await exchangeCode({ code, redirectUri: `${await appOrigin()}/api/google/callback` });
    // People can untick the Search Console box on Google's consent screen.
    if (!hasSearchConsoleScope(tokens.scopes)) return finish(next, "google_scope");
    if (!tokens.email) return finish(next, "google_failed");
    const id = await saveConnection({ userId: user.id, email: tokens.email, scopes: tokens.scopes, refreshToken: tokens.refreshToken });
    await relinkOrphanedWebsites(user.id, id);
  } catch (err) {
    if (err instanceof NoRefreshTokenError) return finish(next, "google_no_refresh");
    console.error("Google connect failed", err instanceof Error ? err.message : err);
    return finish(next, "google_failed");
  }
  return finish(next);
}
