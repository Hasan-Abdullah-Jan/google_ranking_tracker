/** Pure routing rules shared by proxy.ts and the auth pages. No server or client imports. */

/** The demo dashboard is public; every other site page needs a signed-in owner. */
const PUBLIC_SITE = /^\/sites\/demo(\/|$)/;
const PROTECTED_PREFIXES = ["/app", "/onboarding", "/settings", "/billing", "/sites"];
const AUTH_PAGES = ["/login", "/signup"];

function matchesPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isProtectedPath(pathname: string): boolean {
  if (PUBLIC_SITE.test(pathname)) return false;
  return PROTECTED_PREFIXES.some((p) => matchesPrefix(pathname, p));
}

export function isAuthPage(pathname: string): boolean {
  return AUTH_PAGES.some((p) => matchesPrefix(pathname, p));
}

/**
 * Only same-site relative paths are allowed as post-login destinations, which blocks open redirects
 * such as `//evil.com`, `/\evil.com` or `https://evil.com`.
 */
export function safeNext(next: string | null | undefined, fallback = "/app"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(next)) return fallback;
  if (isAuthPage(next.split("?")[0])) return fallback;
  return next;
}

export function loginUrl(next?: string): string {
  return next && next !== "/app" ? `/login?next=${encodeURIComponent(next)}` : "/login";
}

/** Where to go after the emailed link is clicked in the same browser (set by sendMagicLink, read by /auth/confirm). */
export const NEXT_COOKIE = "sr_next";
