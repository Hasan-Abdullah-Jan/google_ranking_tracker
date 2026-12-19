// @vitest-environment node
import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { addMonths } from "@/lib/gsc-dates";
import { fixtureSearchAnalytics } from "@/lib/google/fixtures";
import { PLANS } from "@/lib/plans";
import {
  MAX_ATTEMPTS,
  backfillPlan,
  chunkByDate,
  dailySyncWindow,
  isProvisional,
  retentionCutoff,
  retryDelayMinutes,
  selectQueryRows,
  type QueryDayRow,
} from "@/lib/jobs/plan";

const TODAY = "2026-12-19";

describe("daily sync window", () => {
  it("re-fetches the last 3 stored days through today", () => {
    expect(dailySyncWindow("2026-12-17", TODAY)).toEqual({ start: "2026-12-14", end: TODAY });
  });

  it("starts 28 days back on a site with no data yet", () => {
    expect(dailySyncWindow(null, TODAY)).toEqual({ start: "2026-11-21", end: TODAY });
  });

  it("never reaches past Google's 16 months, or into the future", () => {
    expect(dailySyncWindow("2020-01-01", TODAY).start).toBe(addMonths(TODAY, -16));
    expect(dailySyncWindow("2027-01-10", TODAY).start).toBe(TODAY);
  });
});

describe("provisional days", () => {
  it("follows Google's first_incomplete_date when given", () => {
    expect(isProvisional("2026-12-16", "2026-12-17", TODAY)).toBe(false);
    expect(isProvisional("2026-12-17", "2026-12-17", TODAY)).toBe(true);
  });

  it("treats the last three days as fresh otherwise", () => {
    expect(isProvisional("2026-12-16", null, TODAY)).toBe(false);
    expect(isProvisional("2026-12-17", null, TODAY)).toBe(true);
  });
});

describe("backfill plan", () => {
  it("covers exactly the plan's history, recent window first, without gaps", () => {
    for (const plan of Object.values(PLANS)) {
      const w = backfillPlan(TODAY, plan.historyDays);
      expect(w[0].key).toBe("recent");
      expect(w.at(-1)!.start).toBe(retentionCutoff(TODAY, plan.historyDays) > addMonths(TODAY, -16) ? retentionCutoff(TODAY, plan.historyDays) : addMonths(TODAY, -16));
      for (let i = 1; i < w.length; i++) expect(w[i].end).toBe(addDays(w[i - 1].start, -1));
    }
  });

  it("is 4 windows on Free (90 days) and 17 on Pro (16 months)", () => {
    expect(backfillPlan(TODAY, PLANS.free.historyDays).map((w) => w.key)).toEqual(["recent", "2026-11", "2026-10", "2026-09"]);
    expect(backfillPlan(TODAY, PLANS.pro.historyDays)).toHaveLength(17);
  });
});

describe("top-N query selection", () => {
  const row = (date: string, query: string, impressions: number, clicks = 0): QueryDayRow => ({ date, query, impressions, clicks, position: 5 });
  const rows = [
    row("2026-12-01", "a", 50),
    row("2026-12-01", "b", 40),
    row("2026-12-01", "c", 30),
    row("2026-12-01", "tracked rare", 1),
    row("2026-12-02", "c", 90),
    row("2026-12-02", "a", 10),
    row("2026-12-02", "tie-z", 5, 1),
    row("2026-12-02", "tie-y", 5, 1),
  ];

  it("keeps the top N per day by impressions, plus tracked queries", () => {
    const kept = selectQueryRows(rows, 2, new Set(["tracked rare"]));
    const byDay = (d: string) => kept.filter((r) => r.date === d).map((r) => r.query);
    expect(byDay("2026-12-01")).toEqual(["a", "b", "tracked rare"]);
    expect(byDay("2026-12-02")).toEqual(["c", "a"]);
  });

  it("breaks ties the same way every time", () => {
    const kept = selectQueryRows([...rows].reverse(), 3, new Set());
    expect(kept.filter((r) => r.date === "2026-12-02").map((r) => r.query)).toEqual(["c", "a", "tie-y"]);
  });
});

describe("chunking by date", () => {
  it("covers every day of the window, never splits a day, and respects the size cap", () => {
    const rows = ["2026-12-01", "2026-12-01", "2026-12-02", "2026-12-04", "2026-12-04", "2026-12-04"].map((date) => ({ date }));
    const chunks = chunkByDate(rows, "2026-12-01", "2026-12-05", 3);
    expect(chunks.map((c) => [c.start, c.end, c.rows.length])).toEqual([
      ["2026-12-01", "2026-12-03", 3],
      ["2026-12-04", "2026-12-05", 3],
    ]);
    expect(chunkByDate([], "2026-12-01", "2026-12-03")).toEqual([{ start: "2026-12-01", end: "2026-12-03", rows: [] }]);
  });

  it("keeps an oversized day whole", () => {
    const rows = Array.from({ length: 5 }, () => ({ date: "2026-12-01" }));
    expect(chunkByDate(rows, "2026-12-01", "2026-12-01", 2)).toHaveLength(1);
  });
});

describe("retries", () => {
  it("backs off exponentially, then gives up", () => {
    expect([1, 2, 3, 4].map(retryDelayMinutes)).toEqual([2, 4, 8, 16]);
    expect(retryDelayMinutes(MAX_ATTEMPTS)).toBeNull();
  });
});

describe("fixture Search Console data", () => {
  const site = "sc-domain:leafandkettle.example";
  const window = { startDate: "2026-11-01", endDate: "2026-11-30" };

  it("is deterministic and ends yesterday with two incomplete days", () => {
    const a = fixtureSearchAnalytics(site, { ...window, dimensions: ["date"] }, TODAY);
    const b = fixtureSearchAnalytics(site, { ...window, dimensions: ["date"] }, TODAY);
    expect(a).toEqual(b);
    const recent = fixtureSearchAnalytics(site, { startDate: "2026-12-10", endDate: "2026-12-25", dimensions: ["date"] }, TODAY);
    expect(recent.rows.at(-1)!.keys[0]).toBe("2026-12-18");
    expect(recent.firstIncompleteDate).toBe("2026-12-17");
  });

  it("reaches back 16 months and no further", () => {
    const old = fixtureSearchAnalytics(site, { startDate: "2024-01-01", endDate: "2025-09-01", dimensions: ["date"] }, TODAY);
    expect(old.rows[0].keys[0]).toBe(addMonths(TODAY, -16));
  });

  it("site totals exceed the sum of query rows (Google hides rare queries)", () => {
    const totals = fixtureSearchAnalytics(site, { ...window, dimensions: ["date"] }, TODAY).rows;
    const queries = fixtureSearchAnalytics(site, { ...window, dimensions: ["date", "query"] }, TODAY).rows;
    expect(totals).toHaveLength(30);
    for (const t of totals) {
      const day = queries.filter((q) => q.keys[0] === t.keys[0]);
      expect(day.length).toBeGreaterThan(100);
      expect(t.impressions).toBeGreaterThan(day.reduce((s, q) => s + q.impressions, 0));
      expect(t.clicks).toBeGreaterThanOrEqual(day.reduce((s, q) => s + q.clicks, 0));
      expect(new Set(day.map((q) => q.keys[1])).size).toBe(day.length);
    }
  });

  it("answers [query] sorted by clicks and honours rowLimit", () => {
    const { rows } = fixtureSearchAnalytics(site, { ...window, dimensions: ["query"], rowLimit: 25 }, TODAY);
    expect(rows).toHaveLength(25);
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].clicks).toBeGreaterThanOrEqual(rows[i].clicks);
    expect(rows.map((r) => r.keys[0])).toContain("leaf and kettle");
  });

  it("puts pages on the property's own host", () => {
    const { rows } = fixtureSearchAnalytics("https://blog.copperandsteam.example/", { ...window, dimensions: ["page"] }, TODAY);
    expect(rows.length).toBeGreaterThan(10);
    expect(rows.every((r) => r.keys[0].startsWith("https://blog.copperandsteam.example/"))).toBe(true);
  });
});
