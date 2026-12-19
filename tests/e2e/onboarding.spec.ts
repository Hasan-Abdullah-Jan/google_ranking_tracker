import { expect, test } from "@playwright/test";
import { pacificToday } from "@/lib/gsc-dates";
import { backfillPlan } from "@/lib/jobs/plan";
import { PLANS } from "@/lib/plans";
import { LOCAL, adminSelect, createUser, newEmail, signIn } from "./supabase";

/**
 * Connect Google → pick a property → choose keywords → dashboard, then manage it in Settings. Runs against the
 * local Supabase stack with GSC_FIXTURES=1, so "Google" is the sample Search Console account.
 */

const FIXTURES = process.env.GSC_FIXTURES === "1";

test.describe("onboarding", () => {
  test.skip(!LOCAL || !FIXTURES, "Needs the local Supabase stack and GSC_FIXTURES=1 in .env.local");
  test.skip(({ isMobile }) => isMobile, "Desktop only");

  test("connect, add a website, pick keywords, then manage it in Settings", { tag: "@queue" }, async ({ page }) => {
    const email = newEmail("onboard");
    const userId = await createUser(email);
    await signIn(page, email);
    await expect(page).toHaveURL(/\/onboarding$/);

    // Step 1: connect.
    await page.getByRole("link", { name: "Connect Google Search Console" }).click();
    await expect(page.getByRole("heading", { name: "Pick your website" })).toBeVisible();

    // Step 2: the domain property is preselected; unverified properties are hidden.
    await expect(page.getByRole("radio", { name: /^leafandkettle\.example/ })).toBeChecked();
    await expect(page.getByRole("radio", { name: /www\.leafandkettle\.example/ })).not.toBeChecked();
    await expect(page.getByRole("radio", { name: /blog\.copperandsteam\.example/ })).toBeVisible();
    await expect(page.getByText("unverified.example")).toHaveCount(0);

    // Long property URLs truncate instead of widening the page on a phone.
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.getByRole("button", { name: "Continue" }).click();

    // Step 3: brand terms and keyword picks, capped by the Free plan.
    await expect(page.getByRole("heading", { name: "Choose what to track" })).toBeVisible();
    const siteId = /\/onboarding\/([0-9a-f-]{36})$/.exec(page.url())?.[1];
    expect(siteId).toBeTruthy();
    await expect(page.getByLabel("Your brand names")).toHaveValue("leafandkettle");
    await expect(page.getByText("10 / 10 selected")).toBeVisible();

    await page.getByLabel("Add your own").fill("matcha starter kit");
    await expect(page.getByText("11 / 10 selected")).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Untick 1");
    await expect(page.getByRole("button", { name: "Go to my dashboard" })).toBeDisabled();

    const firstPick = page.getByRole("checkbox").first();
    const firstQuery = await firstPick.getAttribute("value");
    await firstPick.uncheck();
    await expect(page.getByText("10 / 10 selected")).toBeVisible();
    await page.getByRole("button", { name: "Go to my dashboard" }).click();

    await expect(page).toHaveURL(new RegExp(`/sites/${siteId}/overview$`));
    await expect(page.getByRole("heading", { name: "Importing your Search Console data" })).toBeVisible();
    await expect(page.getByRole("progressbar", { name: "History import" })).toBeVisible();

    // No pg_cron locally: the dev-only button drains the queue, and the page updates itself.
    await page.getByRole("button", { name: "Run queue now (dev)" }).click();
    // The Overview switches to the real dashboard as soon as the data lands.
    await expect(page.getByRole("region", { name: "Key metrics" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("progressbar")).toHaveCount(0);

    // What was stored: an encrypted token, tracked keywords, the queued 16-month backfill.
    const [connection] = await adminSelect<{ id: string; status: string; google_tokens: { refresh_token_enc: string } | null }>(
      "google_connections",
      `user_id=eq.${userId}&select=id,status,google_tokens(refresh_token_enc)`,
    );
    expect(connection.status).toBe("active");
    expect(connection.google_tokens?.refresh_token_enc).toMatch(/^v1:/);
    expect(connection.google_tokens?.refresh_token_enc).not.toContain("fixture");

    const keywords = await adminSelect<{ query: string; is_tracked: boolean; is_branded: boolean }>(
      "keywords",
      `website_id=eq.${siteId}&is_tracked=is.true&select=query,is_tracked,is_branded`,
    );
    expect(keywords).toHaveLength(10);
    expect(keywords.map((k) => k.query)).toContain("matcha starter kit");
    expect(keywords.map((k) => k.query)).not.toContain(firstQuery);

    // Free keeps 90 days, so only those are imported.
    const jobs = await adminSelect<{ kind: string; status: string }>("sync_jobs", `website_id=eq.${siteId}&select=kind,status`);
    expect(jobs).toHaveLength(backfillPlan(pacificToday(), PLANS.free.historyDays).length);
    expect(jobs.every((j) => j.kind === "backfill" && j.status === "done")).toBe(true);

    // The Free plan has one website: the picker says so instead of letting a second one through.
    await page.goto("/onboarding");
    await expect(page.getByText("Added")).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Free plan includes 1 website");
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();

    // Settings: disconnecting keeps the website but pauses it; reconnecting resumes it.
    await page.goto("/settings");
    const connections = page.getByRole("list", { name: "Google connections" });
    await expect(connections).toContainText("searchconsole.owner@example.com");
    await expect(connections).toContainText("Connected");
    await connections.getByRole("button", { name: "Disconnect" }).click();
    await page.getByRole("button", { name: "Disconnect" }).last().click();
    await expect(page.getByText("No Google account connected.")).toBeVisible();
    await expect(page.getByRole("list", { name: "Your websites" })).toContainText("Paused");
    expect(await adminSelect("google_connections", `user_id=eq.${userId}&select=id`)).toHaveLength(0);

    await page.goto("/api/google/connect?next=/settings");
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole("list", { name: "Google connections" })).toContainText("Connected");
    await expect(page.getByRole("list", { name: "Your websites" })).not.toContainText("Paused");

    // Removing the website deletes it and its data.
    const websites = page.getByRole("list", { name: "Your websites" });
    await websites.getByRole("button", { name: "Remove" }).click();
    await page.getByRole("button", { name: "Remove" }).last().click();
    await expect(page.getByText("No websites yet.")).toBeVisible();
    expect(await adminSelect("keywords", `website_id=eq.${siteId}&select=id`)).toHaveLength(0);
  });

  test("a property from someone else's account can't be added by editing the form", async ({ page }) => {
    const email = newEmail("forge");
    await createUser(email);
    await signIn(page, email);
    await page.getByRole("link", { name: "Connect Google Search Console" }).click();
    await expect(page.getByRole("heading", { name: "Pick your website" })).toBeVisible();

    const radio = page.getByRole("radio").first();
    const value = (await radio.getAttribute("value"))!;
    await radio.evaluate((el, v) => ((el as HTMLInputElement).value = v), `${value.split("|")[0]}|sc-domain:not-yours.example`);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("isn't available in this Google account");
    await expect(page).toHaveURL(/\/onboarding$/);
  });
});
