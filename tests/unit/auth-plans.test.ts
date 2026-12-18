import { describe, expect, it } from "vitest";
import { isAuthPage, isProtectedPath, loginUrl, safeNext } from "@/lib/auth-paths";
import { isSiteSegment, hrefFor, SITE_NAV } from "@/lib/nav";
import { PLANS, PLAN_IDS, isPlanId, planFeatures } from "@/lib/plans";

describe("isProtectedPath", () => {
  it.each(["/app", "/onboarding", "/settings", "/billing/x", "/sites/123/overview"])("protects %s", (p) => {
    expect(isProtectedPath(p)).toBe(true);
  });
  it.each(["/", "/pricing", "/privacy", "/login", "/sites/demo", "/sites/demo/keywords", "/demo", "/appendix", "/sites-map"])(
    "leaves %s public",
    (p) => expect(isProtectedPath(p)).toBe(false),
  );
  it("only treats the exact demo id as public", () => {
    expect(isProtectedPath("/sites/demo2/overview")).toBe(true);
  });
});

describe("safeNext", () => {
  it("keeps same-site paths with their query", () => {
    expect(safeNext("/sites/abc/keywords?range=3m")).toBe("/sites/abc/keywords?range=3m");
  });
  it.each([
    null,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "/ok\nSet-Cookie: x",
    "/login",
    "/signup?plan=pro",
  ])("rejects %j", (n) => expect(safeNext(n)).toBe("/app"));
  it("uses the given fallback", () => expect(safeNext("//x", "")).toBe(""));
});

describe("auth helpers", () => {
  it("recognises auth pages", () => {
    expect(isAuthPage("/login")).toBe(true);
    expect(isAuthPage("/signup")).toBe(true);
    expect(isAuthPage("/loginx")).toBe(false);
  });
  it("builds login URLs that come back", () => {
    expect(loginUrl("/settings")).toBe("/login?next=%2Fsettings");
    expect(loginUrl("/app")).toBe("/login");
    expect(loginUrl()).toBe("/login");
  });
  it("routes site links through /app when no site is in the URL", () => {
    const keywords = SITE_NAV.find((i) => i.label === "Keywords")!;
    expect(hrefFor(keywords, null)).toBe("/app?to=keywords");
    expect(hrefFor(keywords, "abc", "range=3m")).toBe("/sites/abc/keywords?range=3m");
    expect(isSiteSegment("keywords")).toBe(true);
    expect(isSiteSegment("../settings")).toBe(false);
  });
});

describe("plans", () => {
  it("matches the blueprint's prices and order", () => {
    expect(PLAN_IDS).toEqual(["free", "starter", "pro", "agency"]);
    expect(PLAN_IDS.map((id) => PLANS[id].price)).toEqual([0, 9, 19, 49]);
  });
  it("derives features from limits", () => {
    expect(planFeatures("free")).toEqual([
      "1 website",
      "10 tracked keywords",
      "90 days of history",
      "Site audit: 25 pages, monthly",
      "Top 3 opportunities",
    ]);
    expect(planFeatures("pro")).toContain("5 websites");
    expect(planFeatures("pro")).toContain("16 months of history");
    expect(planFeatures("pro")).toContain("AI explanations (200/month)");
    expect(planFeatures("agency")).toContain("White-label PDF reports");
    expect(planFeatures("starter")).toContain("Weekly email reports");
  });
  it("validates plan ids", () => {
    expect(isPlanId("pro")).toBe(true);
    expect(isPlanId("enterprise")).toBe(false);
    expect(isPlanId("toString")).toBe(false);
  });
});
