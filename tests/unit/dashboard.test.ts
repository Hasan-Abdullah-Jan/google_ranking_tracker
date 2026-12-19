import { describe, expect, it } from "vitest";
import { addDays, eachDay, parseComparison, resolveComparison, resolveRange } from "@/lib/dates";
import { computeDelta } from "@/lib/format";
import { densify, metricValue } from "@/lib/metrics";

const END = "2026-12-18";
const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();

describe("comparison periods", () => {
  it("parses the compare param, defaulting to the previous period", () => {
    expect(parseComparison("year")).toBe("year");
    expect(parseComparison(["year", "previous"])).toBe("year");
    expect(parseComparison("bogus")).toBe("previous");
    expect(parseComparison(undefined)).toBe("previous");
  });

  it("uses the equal-length period just before the range by default", () => {
    const range = resolveRange("28d", END);
    const c = resolveComparison(range, "previous");
    expect(c).toEqual({ mode: "previous", start: range.prevStart, end: range.prevEnd, label: "previous 28 days" });
    expect(addDays(c.end, 1)).toBe(range.start);
  });

  it("compares with the same weekdays 52 weeks earlier for 'last year'", () => {
    const range = resolveRange("3m", END);
    const c = resolveComparison(range, "year");
    expect(c.mode).toBe("year");
    expect(c.label).toBe("same period last year");
    expect(c.start).toBe(addDays(range.start, -364));
    expect(c.end).toBe(addDays(END, -364));
    expect(weekday(c.start)).toBe(weekday(range.start));
    expect(weekday(c.end)).toBe(weekday(END));
  });

  it("falls back to the previous period for ranges too short to compare year over year", () => {
    const c = resolveComparison(resolveRange("7d", END), "year");
    expect(c.mode).toBe("previous");
    expect(c.label).toBe("previous 7 days");
  });
});

describe("daily rows", () => {
  it("lists every day inclusively, across a year boundary", () => {
    expect(eachDay("2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(eachDay("2026-12-02", "2026-12-01")).toEqual([]);
  });

  it("fills days without impressions with zeros and keeps stored rows as they are", () => {
    const stored = { date: "2026-12-02", clicks: 4, impressions: 90, position: 7.5, provisional: true };
    const rows = densify([stored], eachDay("2026-12-01", "2026-12-03"));
    expect(rows).toEqual([
      { date: "2026-12-01", clicks: 0, impressions: 0, position: 0 },
      stored,
      { date: "2026-12-03", clicks: 0, impressions: 0, position: 0 },
    ]);
  });

  it("leaves a gap for position and CTR on days without impressions, instead of plotting rank 0", () => {
    const empty = { date: "2026-12-01", clicks: 0, impressions: 0, position: 0 };
    expect(metricValue(empty, "position")).toBeNull();
    expect(metricValue(empty, "ctr")).toBeNull();
    expect(metricValue(empty, "clicks")).toBe(0);
  });

  it("labels an unchanged CTR in percentage points", () => {
    expect(computeDelta(0.029, 0.029, "percent")?.label).toBe("0 pts");
  });
});
