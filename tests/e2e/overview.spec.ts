import { expect, test } from "@playwright/test";
import { addDays } from "@/lib/dates";
import { fixtureSearchAnalytics } from "@/lib/google/fixtures";
import { pacificToday } from "@/lib/gsc-dates";
import { backfillPlan } from "@/lib/jobs/plan";
import { PLANS } from "@/lib/plans";
import { LOCAL, adminCount, createUser, newEmail, signIn } from "./supabase";

/**
 * The Overview on real (fixture) data. "Done when": for the same 28-day range, clicks, impressions, CTR and
 * position match the Search Console UI within 1%. The fixture's [date] report stands in for that UI.
 */

const FIXTURES = process.env.GSC_FIXTURES === "1";
const CRON_SECRET = process.env.CRON_SECRET;
const PROPERTY = "sc-domain:leafandkettle.example";

/** "6,105" → 6105 · "208.8K" → 208800 · "2.9%" → 0.029 · "22.2" → 22.2 */
function parseKpi(text: string): number {
  const t = text.replace(/,/g, "").trim();
  if (t.endsWith("%")) return Number(t.slice(0, -1)) / 100;
  const scale: Record<string, number> = { K: 1e3, M: 1e6 };
  return t.slice(-1) in scale ? Number(t.slice(0, -1)) * scale[t.slice(-1)] : Number(t);
}

/** What Search Console shows for a date range: sums, CTR = clicks / impressions, position weighted by impressions. */
function searchConsoleTotals(start: string, end: string, today: string) {
  const { rows } = fixtureSearchAnalytics(PROPERTY, { startDate: start, endDate: end, dimensions: ["date"] }, today);
  const clicks = rows.reduce((s, r) => s + r.clicks, 0);
  const impressions = rows.reduce((s, r) => s + r.impressions, 0);
  const position = rows.reduce((s, r) => s + r.position * r.impressions, 0) / impressions;
  return { clicks, impressions, ctr: clicks / impressions, position };
}

test.describe("overview", () => {
  test.skip(!LOCAL || !FIXTURES || !CRON_SECRET, "Needs local Supabase, GSC_FIXTURES=1 and CRON_SECRET in .env.local");
  test.skip(({ isMobile }) => isMobile, "Desktop only");

  test("KPIs match Search Console within 1%, and the comparison toggle explains itself", { tag: "@queue" }, async ({ page, request }) => {
    test.setTimeout(90_000);
    const email = newEmail("overview");
    await createUser(email); // Free plan: 90 days of history.
    await signIn(page, email);
    await page.getByRole("link", { name: "Connect Google Search Console" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Go to my dashboard" }).click();
    await page.waitForURL(/\/sites\/[0-9a-f-]{36}\/overview$/);
    const siteId = page.url().split("/sites/")[1].split("/")[0];

    const today = pacificToday();
    const windows = backfillPlan(today, PLANS.free.historyDays).length;
    const run = () => request.post("/api/jobs/run", { headers: { Authorization: `Bearer ${CRON_SECRET}` } });
    await expect
      .poll(
        async () => {
          expect((await run()).ok()).toBe(true);
          return adminCount("sync_jobs", `website_id=eq.${siteId}&status=eq.done`);
        },
        { timeout: 60_000, intervals: [500] },
      )
      .toBe(windows);

    // The default range is the 28 days ending at the newest day Google has (yesterday), not today.
    await page.reload();
    const end = addDays(today, -1);
    const expected = searchConsoleTotals(addDays(end, -27), end, today);
    const values = page.getByRole("region", { name: "Key metrics" }).getByTestId("kpi-value");
    await expect(values).toHaveCount(4);
    const [clicks, impressions, ctr, position] = (await values.allInnerTexts()).map(parseKpi);
    // Within 1%, or within the display's own rounding (2.9% is ±0.05 points) when that is coarser.
    const near = (shown: number, actual: number, step: number) =>
      expect(Math.abs(shown - actual), `${shown} vs ${actual}`).toBeLessThanOrEqual(Math.max(actual * 0.01, step / 2 + 1e-9));
    near(clicks, expected.clicks, expected.clicks >= 10_000 ? 100 : 1);
    near(impressions, expected.impressions, expected.impressions >= 10_000 ? 100 : 1);
    near(ctr, expected.ctr, 0.001);
    near(position, expected.position, 0.1);

    // Previous period: deltas, overlay and movers.
    const main = page.getByRole("main");
    await expect(main.getByText(/compared with\s+the previous 28 days/)).toBeVisible();
    await expect(page.getByRole("radio", { name: "Previous period" })).toHaveAttribute("aria-checked", "true");
    await expect(main.getByText("Gaining")).toBeVisible();
    await expect(main.getByText("Previous 28 days", { exact: true })).toBeVisible(); // chart legend

    // Last year: Free keeps 90 days, so there's nothing complete to compare with. Say so instead of a fake jump.
    await page.getByRole("radio", { name: "Last year" }).click();
    await expect(page).toHaveURL(/[?&]compare=year/);
    await expect(main.getByText(/compared with\s+the same period last year/)).toBeVisible();
    await expect(main.getByRole("note")).toContainText("so there's no complete same period last year to compare with yet");
    await expect(main.getByText("Gaining")).toHaveCount(0);
    // The KPIs stay the same; only the comparison changed.
    expect((await values.allInnerTexts()).map(parseKpi)).toEqual([clicks, impressions, ctr, position]);

    // Seven days are too short for year over year: the toggle falls back and says why.
    await page.goto(`/sites/${siteId}/overview?range=7d&compare=year`);
    await expect(page.getByRole("radio", { name: "Last year" })).toBeDisabled();
    await expect(page.getByRole("radio", { name: "Previous period" })).toHaveAttribute("aria-checked", "true");
    await expect(main.getByText(/compared with\s+the previous 7 days/)).toBeVisible();
  });
});
