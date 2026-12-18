import { describe, expect, it } from "vitest";
import { addDays, daysBetween, formatDate, formatRelative, parseRange, resolveRange, RANGE_PRESETS } from "@/lib/dates";

describe("dates", () => {
  it("does UTC day arithmetic across month and leap boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(daysBetween("2026-12-01", "2026-12-15")).toBe(14);
  });
  it("resolves an inclusive range and an equal previous period", () => {
    expect(resolveRange("28d", "2026-12-15")).toEqual({
      id: "28d", start: "2026-11-18", end: "2026-12-15", prevStart: "2026-10-21", prevEnd: "2026-11-17", days: 28,
    });
  });
  it("uses whole weeks for every preset so weekdays line up", () => {
    for (const p of RANGE_PRESETS) expect(p.days % 7).toBe(0);
  });
  it("falls back to 28 days for unknown range params", () => {
    expect(parseRange("7d")).toBe("7d");
    expect(parseRange(["3m", "7d"])).toBe("3m");
    expect(parseRange("1y")).toBe("28d");
    expect(parseRange(undefined)).toBe("28d");
  });
  it("formats dates and relative times deterministically", () => {
    expect(formatDate("2026-12-15")).toBe("Dec 15");
    expect(formatDate("2026-12-15", { withYear: true })).toBe("Dec 15, 2026");
    const now = Date.parse("2026-12-18T08:20:00Z");
    expect(formatRelative("2026-12-18T06:20:00Z", now)).toBe("2 h ago");
    expect(formatRelative("2026-12-18T08:19:30Z", now)).toBe("just now");
    expect(formatRelative("2026-12-15T08:20:00Z", now)).toBe("3 d ago");
  });
});
