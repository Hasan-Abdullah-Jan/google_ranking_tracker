import { loadEnvConfig } from "@next/env";
import type { Page } from "@playwright/test";

/** Helpers for e2e tests against the local Supabase stack (`npx supabase start`) and its Mailpit inbox. */
loadEnvConfig(process.cwd());
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
export const LOCAL = Boolean(SUPABASE_URL && SECRET_KEY && /127\.0\.0\.1|localhost/.test(SUPABASE_URL));

export const newEmail = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

const adminHeaders = () => ({ apikey: SECRET_KEY!, Authorization: `Bearer ${SECRET_KEY}`, "Content-Type": "application/json" });

/** Row count with the secret key (bypasses RLS). */
export async function adminCount(table: string, query: string): Promise<number> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, { method: "HEAD", headers: { ...adminHeaders(), Prefer: "count=exact" } });
  if (!res.ok) throw new Error(`count ${table} failed: ${res.status}`);
  return Number(res.headers.get("content-range")?.split("/")[1]);
}

/** Inserts or updates rows with the secret key: test setup only. */
export async function adminWrite(method: "POST" | "PATCH", table: string, query: string, body: object): Promise<void> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, { method, headers: adminHeaders(), body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${method} ${table} failed: ${res.status} ${await res.text()}`);
}

/** Signs in through the UI with the emailed 6-digit code. */
export async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  const { code } = await readEmail(email);
  await page.getByLabel("Sign-in code").fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Reads rows with the secret key (bypasses RLS): for asserting what the app stored. */
export async function adminSelect<T>(table: string, query: string): Promise<T[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    headers: { apikey: SECRET_KEY!, Authorization: `Bearer ${SECRET_KEY}` },
  });
  if (!res.ok) throw new Error(`select ${table} failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as T[];
}

/** Creates a confirmed user and returns its id. */
export async function createUser(email: string): Promise<string> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: SECRET_KEY!, Authorization: `Bearer ${SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, email_confirm: true }),
  });
  if (!res.ok) throw new Error(`createUser failed: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { id: string }).id;
}

/** Polls Mailpit for the newest email to `email` and pulls out the 6-digit code and the sign-in link. */
export async function readEmail(email: string): Promise<{ code: string; link: string }> {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}&limit=1`);
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages?.length) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as { HTML: string; Text: string };
      const code = /\b(\d{6})\b/.exec(msg.Text)?.[1];
      const link = /href="([^"]*\/auth\/confirm[^"]*)"/.exec(msg.HTML)?.[1]?.replaceAll("&amp;", "&");
      if (code && link) return { code, link };
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No sign-in email for ${email}`);
}

