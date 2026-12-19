import "server-only";

/**
 * Google OAuth for Search Console access (blueprint §4.2). This is separate from "Sign in with Google", which
 * Supabase handles and which only ever sees name and email.
 */

export const GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
export const SCOPES = ["openid", "email", GSC_SCOPE] as const;

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";

/** The user removed our access (or the token expired, e.g. 7 days in "Testing" mode). Don't retry: ask them to reconnect. */
export class TokenRevokedError extends Error {
  constructor(message = "Google access was revoked") {
    super(message);
    this.name = "TokenRevokedError";
  }
}

export class GoogleOAuthError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "GoogleOAuthError";
  }
}

function credentials() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new GoogleOAuthError("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not set (see .env.example).");
  return { clientId, clientSecret };
}

export function buildAuthUrl({ redirectUri, state }: { redirectUri: string; state: string }): string {
  const { clientId } = credentials();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPES.join(" "),
    state,
    access_type: "offline", // we need a refresh token for daily syncs
    // Always show the account chooser (the Search Console account is often not the sign-in one) and
    // always ask for consent, so Google returns a refresh token even on reconnect.
    prompt: "select_account consent",
    include_granted_scopes: "true",
  });
  return `${AUTH_URL}?${params}`;
}

export type ExchangedTokens = {
  accessToken: string;
  /** Google omits it when the user already granted offline access and `prompt=consent` was skipped. */
  refreshToken: string | null;
  scopes: string[];
  email: string | null;
};

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
};

async function postToken(body: Record<string, string>): Promise<TokenResponse & { status: number }> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => ({}))) as TokenResponse;
  return { ...json, status: res.status };
}

export async function exchangeCode({ code, redirectUri }: { code: string; redirectUri: string }): Promise<ExchangedTokens> {
  const { clientId, clientSecret } = credentials();
  const json = await postToken({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" });
  if (json.status >= 400 || !json.access_token) {
    throw new GoogleOAuthError(`Code exchange failed: ${json.error ?? json.status}`, json.status);
  }
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? null,
    scopes: (json.scope ?? "").split(" ").filter(Boolean),
    email: json.id_token ? emailFromIdToken(json.id_token) : null,
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<string> {
  const { clientId, clientSecret } = credentials();
  const json = await postToken({ refresh_token: refreshToken, client_id: clientId, client_secret: clientSecret, grant_type: "refresh_token" });
  if (json.error === "invalid_grant") throw new TokenRevokedError();
  if (json.status >= 400 || !json.access_token) throw new GoogleOAuthError(`Token refresh failed: ${json.error ?? json.status}`, json.status);
  return json.access_token;
}

/** Revokes the grant at Google. Best effort: a token that's already invalid counts as revoked. */
export async function revoke(token: string): Promise<void> {
  const res = await fetch(REVOKE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok && res.status !== 400) throw new GoogleOAuthError(`Revoke failed: ${res.status}`, res.status);
}

export function hasSearchConsoleScope(scopes: readonly string[]): boolean {
  return scopes.includes(GSC_SCOPE);
}

/**
 * Reads the email claim from an ID token. Signature checks are skipped on purpose: this token came straight
 * from Google's token endpoint over TLS in our own server-to-server call (OpenID Connect Core §3.1.3.7).
 */
export function emailFromIdToken(idToken: string): string | null {
  const payload = idToken.split(".")[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { email?: unknown };
    return typeof claims.email === "string" ? claims.email.toLowerCase() : null;
  } catch {
    return null;
  }
}
