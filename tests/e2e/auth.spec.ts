import { loadEnvConfig } from "@next/env";
import { expect, test } from "@playwright/test";

/**
 * Sign-up / sign-in against the local Supabase stack (`npx supabase start`). Emails are read from its
 * Mailpit inbox. Skipped when Supabase isn't configured in .env.local.
 */
loadEnvConfig(process.cwd());
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const LOCAL = Boolean(SUPABASE_URL && SECRET_KEY && /127\.0\.0\.1|localhost/.test(SUPABASE_URL));

test.describe("auth", () => {
  test.skip(!LOCAL, "Needs the local Supabase stack (npx supabase start) and .env.local");
  // One project is enough: these tests exercise the server, not the layout.
  test.skip(({ isMobile }) => isMobile, "Desktop only");

  const newEmail = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

  test("sign up with the emailed code lands on onboarding; sign out locks the app again", async ({ page }) => {
    const email = newEmail("signup");
    await page.goto("/signup?plan=pro");
    await expect(page.getByText(/You picked/)).toContainText("Pro");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Create free account" }).click();
    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();

    const { code } = await readEmail(email);
    await page.getByLabel("Sign-in code").fill(code);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(page.getByRole("heading", { name: /Welcome/ })).toBeVisible();

    // Signed in: auth pages bounce to the app, and private pages open.
    await page.goto("/login");
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.goto("/settings");
    await expect(page.getByRole("main").getByText(email)).toBeVisible();
    await page.goto("/billing");
    await expect(page.getByText("Free plan")).toBeVisible();

    await page.goto("/settings");
    await page.getByRole("main").getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/login\?next=%2Fsettings$/);
  });

  test("sign in with the emailed link returns to the page that asked for it", async ({ page }) => {
    const email = newEmail("link");
    await createUser(email);
    await page.goto("/billing");
    await expect(page).toHaveURL(/\/login\?next=%2Fbilling$/);
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();

    // The link is built from Supabase's site_url; point it at the server under test.
    const { link } = await readEmail(email);
    const url = new URL(link);
    await page.goto(url.pathname + url.search);
    await expect(page).toHaveURL(/\/billing$/);
    await expect(page.getByText("Free plan")).toBeVisible();

    // A used link can't sign anyone in again.
    await page.context().clearCookies();
    await page.goto(url.pathname + url.search);
    await expect(page).toHaveURL(/\/login\?error=link_expired$/);
    await expect(page.getByRole("main").getByRole("alert")).toContainText("expired");
  });

  test("sign in never creates accounts", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(newEmail("unknown"));
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("couldn't find an account");
    await expect(page.getByRole("link", { name: "Create a free account" }).first()).toBeVisible();
  });

  test("a wrong code is rejected with a clear message", async ({ page }) => {
    const email = newEmail("badcode");
    await createUser(email);
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await page.getByLabel("Sign-in code").fill("000000");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("wrong or has expired");
  });

  test("private pages send signed-out visitors to sign in; the demo stays public", async ({ page }) => {
    for (const path of ["/onboarding", "/settings", "/billing", "/app", "/sites/00000000-0000-0000-0000-000000000000/overview"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login(\?next=|$)/);
    }
    await page.goto("/sites/demo/keywords");
    await expect(page.getByRole("heading", { name: "Keywords" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Start free" }).first()).toBeVisible();
  });

  test("a broken sign-in link shows a friendly error", async ({ page }) => {
    await page.goto("/auth/confirm?token_hash=x&type=email&next=//evil.example");
    await expect(page).toHaveURL(/\/login\?error=link_expired$/);
  });
});

async function createUser(email: string) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: SECRET_KEY!, Authorization: `Bearer ${SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, email_confirm: true }),
  });
  if (!res.ok) throw new Error(`createUser failed: ${res.status} ${await res.text()}`);
}

/** Polls Mailpit for the newest email to `email` and pulls out the 6-digit code and the sign-in link. */
async function readEmail(email: string): Promise<{ code: string; link: string }> {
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

