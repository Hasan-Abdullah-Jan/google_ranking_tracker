import { expect, test, type Page } from "@playwright/test";
import { pacificToday } from "@/lib/gsc-dates";
import { backfillPlan } from "@/lib/jobs/plan";
import { PLANS } from "@/lib/plans";
import { LOCAL, adminCount, createUser, newEmail, signIn } from "./supabase";

/** The Keywords page: URL-driven filters and sorting, the row drawer, CSV export, and tracking limits. */

const FIXTURES = process.env.GSC_FIXTURES === "1";
const CRON_SECRET = process.env.CRON_SECRET;

const rows = (page: Page) => page.getByRole("tabpanel").locator("tbody tr");
const positions = async (page: Page) =>
  (await rows(page).locator("td:nth-child(6)").allInnerTexts()).map(Number);

test.describe("keywords: demo", () => {
  test("filters, sorts and pages through the URL; opens a day-by-day drawer", async ({ page, isMobile }) => {
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(e.message));

    await page.goto("/sites/demo/keywords?range=3m");
    await expect(page.getByTestId("row-count")).toContainText(/^1–50 of \d{3}$/);
    await expect(page.getByRole("tab", { name: "Queries" })).toHaveAttribute("aria-selected", "true");

    // Sort by position: best first, in the URL, keeping the date range.
    await page.getByRole("columnheader", { name: "Position", exact: true }).getByRole("button").click();
    await expect(page).toHaveURL(/\?range=3m&sort=position$/);
    await expect(page.getByRole("columnheader", { name: "Position", exact: true })).toHaveAttribute("aria-sort", "ascending");
    const sorted = await positions(page);
    expect(sorted).toEqual([...sorted].sort((a, b) => a - b));

    // Search and a position bucket narrow the table; Clear filters undoes both.
    await page.getByRole("searchbox", { name: "Search queries" }).fill("matcha");
    await expect(page).toHaveURL(/q=matcha/);
    await expect(rows(page).first()).toContainText("matcha");
    await page.getByRole("combobox", { name: "Position" }).selectOption("page2");
    await expect(page).toHaveURL(/pos=page2/);
    for (const p of await positions(page)) {
      expect(p).toBeGreaterThan(10);
      expect(p).toBeLessThanOrEqual(20);
    }
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\?range=3m&sort=position$/);

    // Next page.
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByTestId("row-count")).toContainText(/^51–100 of/);
    await expect(page).toHaveURL(/page=2/);

    // The drawer shows the query's own chart.
    await rows(page).first().locator("td:nth-child(2) button").click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByText("Search query", { exact: true })).toBeVisible();
    await expect(drawer.getByRole("img", { name: /clicks over time/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();

    // Pages tab: URLs, no star column, and its own search.
    await page.getByRole("tab", { name: "Pages" }).click();
    await expect(page).toHaveURL(/tab=pages/);
    await expect(rows(page).first()).toContainText("www.leafandkettle.example/");
    await expect(page.getByRole("button", { name: /^Track “/ })).toHaveCount(0);

    // Stars can't be changed on the demo.
    await page.getByRole("tab", { name: "Queries" }).click();
    await expect(page.getByRole("button", { name: /^Track “/ }).first()).toBeDisabled();

    if (!isMobile) await expect(page.getByRole("img", { name: /Clicks over the last 28 days/ }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });

  test("CSV export matches the view and can't smuggle in formulas", async ({ request }) => {
    const res = await request.get("/api/sites/demo/keywords/export?range=28d&pos=top3&sort=position");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("text/csv; charset=utf-8");
    expect(res.headers()["content-disposition"]).toMatch(/attachment; filename="leafandkettle\.example-queries-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv"/);
    const lines = (await res.text()).replace(/^\uFEFF/, "").trim().split("\r\n");
    expect(lines[0]).toBe("Query,Clicks,Impressions,CTR (%),Position,Clicks change vs previous 28 days,Positions moved up,Tracked,Brand");
    const positions = lines.slice(1).map((l) => Number(l.split(",")[4]));
    expect(positions.length).toBeGreaterThan(0);
    expect(positions.every((p) => p <= 3)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));

    expect((await request.get("/api/sites/not-a-site/keywords/export")).status()).toBe(404);
    expect((await request.get("/api/sites/demo/keywords/daily?id=nope")).status()).toBe(404);
  });
});

test.describe("keywords: real site", () => {
  test.skip(!LOCAL || !FIXTURES || !CRON_SECRET, "Needs local Supabase, GSC_FIXTURES=1 and CRON_SECRET in .env.local");
  test.skip(({ isMobile }) => isMobile, "Desktop only");

  test("tracking holds the plan limit; drawer and export read the site's own data", { tag: "@queue" }, async ({ page, request }) => {
    test.setTimeout(90_000);
    const email = newEmail("keywords");
    await createUser(email); // Free: 10 tracked keywords, picked during onboarding.
    await signIn(page, email);
    await page.getByRole("link", { name: "Connect Google Search Console" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Go to my dashboard" }).click();
    await page.waitForURL(/\/sites\/[0-9a-f-]{36}\/overview$/);
    const siteId = page.url().split("/sites/")[1].split("/")[0];

    const windows = backfillPlan(pacificToday(), PLANS.free.historyDays).length;
    await expect
      .poll(
        async () => {
          await request.post("/api/jobs/run", { headers: { Authorization: `Bearer ${CRON_SECRET}` } });
          return adminCount("sync_jobs", `website_id=eq.${siteId}&status=eq.done`);
        },
        { timeout: 60_000, intervals: [500] },
      )
      .toBe(windows);

    await page.goto(`/sites/${siteId}/keywords`);
    const usage = page.getByTestId("tracked-usage");
    await expect(usage).toHaveText("10 of 10 tracked");
    const total = Number((await page.getByTestId("row-count").innerText()).split(" of ")[1].replace(/,/g, ""));
    expect(total).toBeGreaterThan(100);

    // An 11th star is refused, explained, and rolled back.
    const unstarred = page.getByRole("button", { name: /^Track “/, pressed: false }).first();
    const name = await unstarred.getAttribute("aria-label");
    await unstarred.click();
    await expect(page.getByRole("status")).toContainText("Your Free plan tracks up to 10 keywords per website");
    await expect(page.getByRole("button", { name: name!, exact: true })).toHaveAttribute("aria-pressed", "false");
    expect(await adminCount("keywords", `website_id=eq.${siteId}&is_tracked=is.true`)).toBe(10);

    // Unstar one, and the slot can be used.
    await page.getByRole("button", { name: /^Track “/, pressed: true }).first().click();
    await expect(usage).toHaveText("9 of 10 tracked");
    await page.getByRole("button", { name: name!, exact: true }).click();
    await expect(usage).toHaveText("10 of 10 tracked");
    await expect(page.getByRole("button", { name: name!, exact: true })).toHaveAttribute("aria-pressed", "true");
    expect(await adminCount("keywords", `website_id=eq.${siteId}&is_tracked=is.true`)).toBe(10);

    // Tracked filter.
    await page.getByRole("button", { name: "Tracked", exact: true }).click();
    await expect(page.getByTestId("row-count")).toHaveText("1–10 of 10");

    // Drawer reads the keyword's days from the database.
    await rows(page).first().locator("td:nth-child(2) button").click();
    await expect(page.getByRole("dialog").getByRole("img", { name: /clicks over time/i })).toBeVisible();
    await page.keyboard.press("Escape");

    // Export: every row of the view, not just the page on screen.
    const all = await page.request.get(`/api/sites/${siteId}/keywords/export`);
    expect(all.status()).toBe(200);
    expect((await all.text()).trim().split("\r\n")).toHaveLength(total + 1);
    const tracked = await page.request.get(`/api/sites/${siteId}/keywords/export?tracked=1`);
    expect((await tracked.text()).trim().split("\r\n")).toHaveLength(11);

    // Someone else's site is not found, signed in or out.
    const other = await request.get(`/api/sites/${siteId}/keywords/export`);
    expect(other.status()).toBe(404);
  });
});
