import { describe, expect, it } from "vitest";
import { computeDelta, formatMetric, formatNumber, formatPercent, formatPosition } from "@/lib/format";

describe("formatting", () => {
  it("keeps small numbers exact and compacts from 10,000", () => {
    expect(formatNumber(1284)).toBe("1,284");
    expect(formatNumber(12_940)).toBe("12.9K");
    expect(formatNumber(4_200_000)).toBe("4.2M");
    expect(formatNumber(12_940, { compact: false })).toBe("12,940");
  });
  it("formats CTR ratios and positions", () => {
    expect(formatPercent(0.0423)).toBe("4.2%");
    expect(formatPosition(8.04)).toBe("8.0");
    expect(formatMetric(0.1, "percent")).toBe("10.0%");
  });
});

describe("computeDelta", () => {
  it("reports relative change for counts", () => {
    expect(computeDelta(140, 70, "number")).toMatchObject({ direction: "up", sentiment: "good", label: "100.0%" });
    expect(computeDelta(50, 100, "number")).toMatchObject({ direction: "down", sentiment: "bad", label: "50.0%" });
  });
  it("treats a smaller position number as moving up (good)", () => {
    expect(computeDelta(5, 9, "position")).toMatchObject({ direction: "up", sentiment: "good", label: "4.0" });
    expect(computeDelta(9, 5, "position")).toMatchObject({ direction: "down", sentiment: "bad", label: "4.0" });
  });
  it("reports CTR change in percentage points", () => {
    expect(computeDelta(0.05, 0.04, "percent")).toMatchObject({ direction: "up", sentiment: "good", label: "1.0 pts" });
  });
  it("inverts colour, not arrow, for lowerIsBetter metrics", () => {
    expect(computeDelta(12, 20, "number", { lowerIsBetter: true })).toMatchObject({ direction: "down", sentiment: "good" });
  });
  it("is neutral for negligible change and null when there is no baseline", () => {
    expect(computeDelta(100, 100, "number")).toMatchObject({ direction: "flat", sentiment: "neutral" });
    expect(computeDelta(10, 0, "number")).toBeNull();
    expect(computeDelta(null, 5, "number")).toBeNull();
    expect(computeDelta(0.1, null, "percent")).toBeNull();
  });
  it("writes an accessible description naming the period", () => {
    expect(computeDelta(5, 9, "position", { period: "previous 28 days" })?.description).toBe("moved up 4.0 vs previous 28 days");
  });
});
