import { expect, test } from "@playwright/test";
import { addDays, daysBetween } from "@/lib/dates";
import { pacificToday } from "@/lib/gsc-dates";
import { backfillPlan } from "@/lib/jobs/plan";
import { PLANS } from "@/lib/plans";
import { LOCAL, adminCount, adminSelect, adminWrite, createUser, newEmail, signIn } from "./supabase";

/**
 * The sync engine through its real entry point, /api/jobs/run (what pg_cron calls), against the local Supabase
 * stack with GSC_FIXTURES=1.
 */

const FIXTURES = process.env.GSC_FIXTURES === "1";
const CRON_SECRET = process.env.CRON_SECRET;

test.describe("sync engine", () => {
  test.skip(!LOCAL || !FIXTURES || !CRON_SECRET, "Needs local Supabase, GSC_FIXTURES=1 and CRON_SECRET in .env.local");
  test.skip(({ isMobile }) => isMobile, "Desktop only");

  test("the queue endpoint refuses callers without the secret", async ({ request }) => {
    expect((await request.post("/api/jobs/run")).status()).toBe(401);
    expect((await request.post("/api/jobs/run", { headers: { Authorization: "Bearer wrong" } })).status()).toBe(401);
    expect((await request.get("/api/jobs/run")).status()).toBe(405);
  });

  test("Pro imports 16 months, and a daily sync run twice changes nothing", { tag: "@queue" }, async ({ page, request }) => {
    test.setTimeout(90_000);
    const email = newEmail("sync");
    const userId = await createUser(email);
    await adminWrite("PATCH", "subscriptions", `user_id=eq.${userId}`, { plan: "pro" });

    await signIn(page, email);
    await page.getByRole("link", { name: "Connect Google Search Console" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Go to my dashboard" }).click();
    await page.waitForURL(/\/sites\/[0-9a-f-]{36}\/overview$/);
    const siteId = page.url().split("/sites/")[1].split("/")[0];

    const today = pacificToday();
    const windows = backfillPlan(today, PLANS.pro.historyDays);
    expect(windows).toHaveLength(17);

    // Drain the queue the way pg_cron does.
    const run = () => request.post("/api/jobs/run", { headers: { Authorization: `Bearer ${CRON_SECRET}` } });
    await expect
      .poll(
        async () => {
          expect((await run()).ok()).toBe(true);
          return adminCount("sync_jobs", `website_id=eq.${siteId}&status=eq.done`);
        },
        { timeout: 60_000, intervals: [500] },
      )
      .toBe(17);

    // Every day from the plan's first day through yesterday (Google's newest), nothing missing.
    const latest = addDays(today, -1);
    const expectedDays = daysBetween(windows.at(-1)!.start, latest) + 1;
    const site = `website_id=eq.${siteId}`;
    expect(await adminCount("search_performance", site)).toBe(expectedDays);
    const [website] = await adminSelect<{ latest_data_date: string; final_data_date: string; backfill_done: boolean }>(
      "websites",
      `id=eq.${siteId}&select=latest_data_date,final_data_date,backfill_done`,
    );
    expect(website).toEqual({ latest_data_date: latest, final_data_date: addDays(today, -3), backfill_done: true });
    expect(await adminCount("search_performance", `${site}&provisional=is.true`)).toBe(2);

    const snapshot = async () => ({
      days: await adminCount("search_performance", site),
      queryRows: await adminCount("keyword_performance", site),
      keywords: await adminCount("keywords", site),
      pageRows: await adminCount("page_performance", site),
      pages: await adminCount("website_pages", site),
      tracked: await adminCount("keywords", `${site}&is_tracked=is.true`),
    });
    const before = await snapshot();
    expect(before.queryRows).toBeGreaterThan(100_000);
    expect(before.tracked).toBe(10);

    for (const key of ["e2e-1", "e2e-2"]) {
      await adminWrite("POST", "sync_jobs", "", { website_id: siteId, kind: "daily_sync", dedupe_key: key });
      await expect
        .poll(
          async () => {
            await run();
            return adminCount("sync_jobs", `${site}&kind=eq.daily_sync&dedupe_key=eq.${key}&status=eq.done`);
          },
          { timeout: 20_000, intervals: [300] },
        )
        .toBe(1);
      expect(await snapshot()).toEqual(before);
    }

    // The Overview shows the dashboard; pages not built yet summarize what was imported.
    await page.reload();
    await expect(page.getByRole("region", { name: "Key metrics" })).toBeVisible();
    await page.goto(`/sites/${siteId}/opportunities`);
    await expect(page.getByRole("heading", { name: "Your Google data is in" })).toBeVisible();
    await expect(page.getByText(expectedDays.toLocaleString("en-US"), { exact: true })).toBeVisible();
    await expect(page.getByRole("progressbar")).toHaveCount(0);
  });
});
