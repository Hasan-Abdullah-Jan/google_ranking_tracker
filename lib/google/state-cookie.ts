import { randomBytes, timingSafeEqual } from "node:crypto";
import { safeNext } from "@/lib/auth-paths";

/** CSRF protection for the Google OAuth round trip: a random state in an httpOnly cookie, checked on return. */

export const STATE_COOKIE = "sr_google_oauth";
export const STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const, // the return from Google is a top-level GET, which lax cookies survive
  secure: process.env.NODE_ENV === "production",
  path: "/api/google",
  maxAge: 600,
};

export function newState(): string {
  return randomBytes(24).toString("base64url");
}

export function serializeState(state: string, next: string): string {
  return JSON.stringify({ state, next: safeNext(next, "/onboarding") });
}

/** The `next` path when the returned state matches the cookie, otherwise null. */
export function checkState(cookieValue: string | undefined, returnedState: string | null): { next: string } | null {
  if (!cookieValue || !returnedState) return null;
  let parsed: { state?: unknown; next?: unknown };
  try {
    parsed = JSON.parse(cookieValue);
  } catch {
    return null;
  }
  if (typeof parsed.state !== "string") return null;
  const a = Buffer.from(parsed.state);
  const b = Buffer.from(returnedState);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { next: safeNext(typeof parsed.next === "string" ? parsed.next : null, "/onboarding") };
}
