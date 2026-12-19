/**
 * Fixture mode (GSC_FIXTURES=1) runs the whole Google flow against built-in sample data, so the product can be
 * developed and tested without a Google Cloud project. It can never switch on in a Vercel production deployment.
 */
export function gscFixturesEnabled(): boolean {
  return process.env.GSC_FIXTURES === "1" && process.env.VERCEL_ENV !== "production";
}

export function googleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/** True when "Connect Google" can work at all: real credentials, or fixture mode. */
export function googleConnectAvailable(): boolean {
  return gscFixturesEnabled() || googleOAuthConfigured();
}

/** The refresh token stored for fixture connections. Never a real Google token. */
export const FIXTURE_REFRESH_TOKEN = "fixture-refresh-token";
export const FIXTURE_ACCESS_TOKEN = "fixture-access-token";
export const FIXTURE_GOOGLE_EMAIL = "searchconsole.owner@example.com";
