import { describe, expect, it } from "vitest";
import { buildChartPoints, summarize, type DailyRow } from "@/lib/metrics";
import { DEMO_SITE, getDailyPerformance } from "@/lib/demo/data";

const rows: DailyRow[] = [
  { date: "2026-12-10", clicks: 10, impressions: 100, position: 10 },
  { date: "2026-12-11", clicks: 30, impressions: 300, position: 2 },
  { date: "2026-12-12", clicks: 5, impressions: 100, position: 4, provisional: true },
];

describe("summarize", () => {
  it("matches get_overview math: CTR from sums, position weighted by impressions", () => {
    const t = summarize(rows.slice(0, 2));
    expect(t.clicks).toBe(40);
    expect(t.ctr).toBeCloseTo(0.1);
    expect(t.position).toBeCloseTo((10 * 100 + 2 * 300) / 400); // 4, not the plain average 6
  });
  it("returns null ratios with no impressions", () => {
    expect(summarize([])).toEqual({ clicks: 0, impressions: 0, ctr: null, position: null });
  });
});

describe("buildChartPoints", () => {
  it("draws finalized days solid and joins the dashed provisional segment", () => {
    const pts = buildChartPoints(rows, [], "clicks");
    expect(pts.map((p) => p.final)).toEqual([10, 30, null]);
    expect(pts.map((p) => p.fresh)).toEqual([null, 30, 5]); // last final point repeats so the lines connect
  });
  it("aligns the comparison period day by day and computes CTR", () => {
    const prev = rows.map((r) => ({ ...r, date: `2026-11-${r.date.slice(-2)}`, clicks: r.clicks * 2 }));
    const pts = buildChartPoints(rows, prev, "ctr");
    expect(pts[0].previous).toBeCloseTo(0.2);
    expect(pts[0].previousDate).toBe("2026-11-10");
  });
});

describe("demo data", () => {
  it("is deterministic and respects the requested range", () => {
    const a = getDailyPerformance(DEMO_SITE, "2026-11-18", "2026-12-15");
    const b = getDailyPerformance(DEMO_SITE, "2026-11-18", "2026-12-15");
    expect(a).toHaveLength(28);
    expect(a[0].date).toBe("2026-11-18");
    expect(a.at(-1)!.date).toBe("2026-12-15");
    expect(a).toEqual(b);
  });
  it("marks days after the final data date as provisional", () => {
    const tail = getDailyPerformance(DEMO_SITE, "2026-12-12", "2026-12-15");
    expect(tail.map((r) => r.provisional)).toEqual([false, false, true, true]);
  });
  it("returns nothing before the 16-month history starts", () => {
    expect(getDailyPerformance(DEMO_SITE, "2020-01-01", "2020-01-28")).toEqual([]);
  });
});

describe("demo keywords", () => {
  it("never implies a previous position better than 1", async () => {
    const { getKeywords } = await import("@/lib/demo/data");
    for (const k of getKeywords()) expect(k.position + (k.positionChange ?? 0)).toBeGreaterThanOrEqual(1 - 1e-9);
  });
});
