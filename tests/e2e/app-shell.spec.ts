import { expect, test, type Page } from "@playwright/test";

/** Fails the test on any console error or uncaught exception. */
function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  return problems;
}

test("overview renders KPIs, chart and opportunities without console errors", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/demo");
  await expect(page).toHaveURL(/\/sites\/demo\/overview$/);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(page.getByTestId("kpi-value")).toHaveCount(4);
  await expect(page.getByText("Data through Dec 15")).toBeVisible();
  await expect(page.getByRole("img", { name: /clicks over time/i })).toBeVisible();
  await page.getByRole("tab", { name: "Position" }).click();
  await expect(page.getByRole("img", { name: /position over time/i })).toBeVisible();
  await page.getByRole("button", { name: "Show as table" }).click();
  await expect(page.getByRole("cell", { name: /Dec 15, 2026/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Do these next" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("date range lives in the URL and survives navigation", async ({ page, isMobile }) => {
  await page.goto("/sites/demo/overview");
  const clicks28 = await page.getByTestId("kpi-value").first().textContent();
  await page.getByRole("button", { name: /Date range/ }).click();
  await page.getByRole("menuitemradio", { name: "Last 3 months" }).click();
  await expect(page).toHaveURL(/range=3m/);
  await expect(page.getByTestId("kpi-value").first()).not.toHaveText(clicks28!);

  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Keywords" }).click();
  await expect(page).toHaveURL(/\/sites\/demo\/keywords\?range=3m$/);
  await expect(page.getByRole("heading", { name: "Keywords" })).toBeVisible();
});

test("keywords table sorts by column", async ({ page }) => {
  await page.goto("/sites/demo/keywords");
  const header = page.getByRole("columnheader", { name: "Clicks", exact: true });
  await expect(header).toHaveAttribute("aria-sort", "descending");
  await header.getByRole("button").click();
  await expect(header).toHaveAttribute("aria-sort", "ascending");
});

test("opportunities can be marked done and undone", async ({ page }) => {
  await page.goto("/sites/demo/opportunities");
  await page.getByRole("button", { name: "Mark done" }).first().click();
  await expect(page.getByRole("status").first()).toContainText("Marked as done");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Mark done" })).toHaveCount(4);
});

test("theme can be switched to dark and back", async ({ page }) => {
  await page.goto("/sites/demo/overview");
  const toggle = page.getByRole("button", { name: "Change theme" }).locator("visible=true").first();
  await toggle.click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await toggle.click();
  await page.getByRole("menuitemradio", { name: "Light" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});

test("mobile drawer navigates and closes", async ({ page, isMobile }) => {
  test.skip(!isMobile, "drawer is mobile-only");
  await page.goto("/sites/demo/overview");
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Opportunities" }).click();
  await expect(page).toHaveURL(/\/opportunities$/);
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("no horizontal overflow on key pages", async ({ page }) => {
  for (const path of ["overview", "keywords", "opportunities", "audit"]) {
    await page.goto(`/sites/demo/${path}`);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} overflows horizontally`).toBeLessThanOrEqual(0);
  }
});

test("unknown page shows a helpful not-found page", async ({ page }) => {
  await page.goto("/this-page-does-not-exist");
  await expect(page.getByRole("heading", { name: "We couldn't find that page" })).toBeVisible();
});
