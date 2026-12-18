"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSupabasePublicEnv, supabasePublicEnv } from "@/lib/env";
import { NEXT_COOKIE, safeNext } from "@/lib/auth-paths";
import { homePathFor } from "@/lib/home-path";
import { appOrigin } from "@/lib/origin";
import { isPlanId } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

export type EmailStepState =
  | { status: "idle" }
  | { status: "error"; message: string; email?: string }
  | { status: "sent"; email: string };

export type CodeStepState = { status: "idle" } | { status: "error"; message: string };

const emailSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email({ error: "Enter a valid email address." })),
  mode: z.enum(["login", "signup"]),
  plan: z.string().optional(),
  next: z.string().optional(),
});

/** Sends a sign-in email with both a one-click link and a 6-digit code. */
const NOT_CONFIGURED = "Sign-in isn't switched on for this site yet. Please try again later.";

export async function sendMagicLink(_prev: EmailStepState, formData: FormData): Promise<EmailStepState> {
  if (!supabasePublicEnv()) return { status: "error", message: NOT_CONFIGURED };
  const parsed = emailSchema.safeParse({
    email: formData.get("email"),
    mode: formData.get("mode"),
    plan: formData.get("plan") ?? undefined,
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  }
  const { email, mode, plan, next } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      // Only /signup creates accounts; /login never does, so a typo can't make a stray account.
      shouldCreateUser: mode === "signup",
      emailRedirectTo: `${await appOrigin()}/auth/confirm`,
      data: mode === "signup" ? { intended_plan: isPlanId(plan) ? plan : "free" } : undefined,
    },
  });

  if (error) {
    if (error.code === "otp_disabled" || /signups not allowed/i.test(error.message)) {
      return { status: "error", email, message: "We couldn't find an account for that email. Create one for free instead." };
    }
    if (error.status === 429 || error.code === "over_email_send_rate_limit") {
      return { status: "error", email, message: "We just sent you an email. Please wait a minute before asking for another." };
    }
    console.error("signInWithOtp failed", error.code, error.message);
    return { status: "error", email, message: "We couldn't send the email right now. Please try again in a moment." };
  }
  // The email link can't carry `next` (Supabase builds it), so remember it here for /auth/confirm.
  const destination = safeNext(next, "");
  const jar = await cookies();
  if (destination) {
    jar.set(NEXT_COOKIE, destination, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/auth", maxAge: 3600 });
  } else {
    jar.delete({ name: NEXT_COOKIE, path: "/auth" });
  }
  return { status: "sent", email };
}

const codeSchema = z.object({
  email: z.email(),
  token: z.string().trim().regex(/^\d{6,10}$/, "Enter the code from the email."),
  next: z.string().optional(),
});

/** Signs in with the code from the email: works even when the link opens in another browser or app. */
export async function verifyCode(_prev: CodeStepState, formData: FormData): Promise<CodeStepState> {
  if (!supabasePublicEnv()) return { status: "error", message: NOT_CONFIGURED };
  const parsed = codeSchema.safeParse({
    email: formData.get("email"),
    token: String(formData.get("token") ?? "").replace(/\s/g, ""),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Enter the code from the email." };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.token, type: "email" });
  if (error) return { status: "error", message: "That code is wrong or has expired. Check the latest email, or send a new one." };
  redirect(safeNext(parsed.data.next, "") || (await homePathFor(supabase)));
}

/** Google here only signs you in (name and email). Search Console access is asked for separately, in onboarding. */
export async function signInWithGoogle(formData: FormData): Promise<void> {
  if (!supabasePublicEnv()) redirect("/login?error=google_unavailable");
  const next = safeNext(String(formData.get("next") ?? ""));
  if (!(await googleProviderEnabled())) redirect("/login?error=google_unavailable");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await appOrigin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/login?error=google_unavailable");
  redirect(data.url);
}

export async function signOut(): Promise<void> {
  if (!supabasePublicEnv()) redirect("/");
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/** Supabase returns a raw JSON error page for a disabled provider, so check first and show our own message. */
async function googleProviderEnabled(): Promise<boolean> {
  const { url, key } = requireSupabasePublicEnv();
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, signal: AbortSignal.timeout(3000) });
    if (!res.ok) return false;
    const settings = (await res.json()) as { external?: Record<string, boolean> };
    return Boolean(settings.external?.google);
  } catch {
    return false;
  }
}
