// @vitest-environment node
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DecryptionError, decrypt, encrypt } from "@/lib/crypto";
import { GSC_SCOPE, TokenRevokedError, buildAuthUrl, emailFromIdToken, hasSearchConsoleScope, refreshAccessToken } from "@/lib/google/oauth";
import { defaultSiteName, describeProperty, hostOf, preferredSite, usableSites, type GscSite } from "@/lib/google/sites";
import { checkState, serializeState } from "@/lib/google/state-cookie";
import { cleanBrandTerms, isBranded, normalizeTerm, suggestBrandTerms } from "@/lib/brand";
import { addMonths, backfillWindows, pacificToday } from "@/lib/gsc-dates";
import { addDays } from "@/lib/dates";
import { gscFixturesEnabled } from "@/lib/google/mode";

const KEY = randomBytes(32).toString("base64");

describe("token encryption", () => {
  it("round-trips and never stores the plaintext", () => {
    const secret = "1//0refresh-token-ünïcode";
    const sealed = encrypt(secret, KEY);
    expect(sealed).toMatch(/^v1:[^:]+:[^:]+:[^:]+$/);
    expect(sealed).not.toContain(secret);
    expect(decrypt(sealed, KEY)).toBe(secret);
  });

  it("uses a fresh IV every time", () => {
    expect(encrypt("same", KEY)).not.toBe(encrypt("same", KEY));
  });

  it("rejects tampering, a wrong key and unknown formats", () => {
    const sealed = encrypt("token", KEY);
    const [v, iv, tag, ct] = sealed.split(":");
    const flipped = Buffer.from(ct, "base64");
    flipped[0] ^= 1;
    expect(() => decrypt([v, iv, tag, flipped.toString("base64")].join(":"), KEY)).toThrow(DecryptionError);
    expect(() => decrypt(sealed, randomBytes(32).toString("base64"))).toThrow(DecryptionError);
    expect(() => decrypt(`v2:${iv}:${tag}:${ct}`, KEY)).toThrow(DecryptionError);
    expect(() => decrypt("plaintext", KEY)).toThrow(DecryptionError);
  });

  it("refuses a missing or short key", () => {
    expect(() => encrypt("x", undefined)).toThrow(/TOKEN_ENCRYPTION_KEY/);
    expect(() => encrypt("x", randomBytes(16).toString("base64"))).toThrow(/32 bytes/);
  });
});

describe("Google OAuth", () => {
  beforeEach(() => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "client-123");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret-456");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("asks for offline, read-only Search Console access with the account chooser", () => {
    const url = new URL(buildAuthUrl({ redirectUri: "https://app.test/api/google/callback", state: "abc" }));
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    const p = url.searchParams;
    expect(p.get("client_id")).toBe("client-123");
    expect(p.get("redirect_uri")).toBe("https://app.test/api/google/callback");
    expect(p.get("response_type")).toBe("code");
    expect(p.get("access_type")).toBe("offline");
    expect(p.get("prompt")).toBe("select_account consent");
    expect(p.get("state")).toBe("abc");
    expect(p.get("scope")?.split(" ")).toEqual(["openid", "email", GSC_SCOPE]);
    expect(url.toString()).not.toContain("secret-456");
  });

  it("checks the granted scopes", () => {
    expect(hasSearchConsoleScope(["openid", GSC_SCOPE])).toBe(true);
    expect(hasSearchConsoleScope(["openid", "email"])).toBe(false);
  });

  it("reads the email from an ID token", () => {
    const payload = Buffer.from(JSON.stringify({ email: "Owner@Example.com" })).toString("base64url");
    expect(emailFromIdToken(`h.${payload}.s`)).toBe("owner@example.com");
    expect(emailFromIdToken("nonsense")).toBeNull();
    expect(emailFromIdToken("h.!!!.s")).toBeNull();
  });

  it("turns invalid_grant into TokenRevokedError", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 })));
    await expect(refreshAccessToken("old")).rejects.toBeInstanceOf(TokenRevokedError);
  });

  it("returns a fresh access token", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ access_token: "ya29.fresh" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(refreshAccessToken("rt")).resolves.toBe("ya29.fresh");
    const body = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as URLSearchParams;
    expect(body.get("grant_type")).toBe("refresh_token");
    expect(body.get("refresh_token")).toBe("rt");
  });
});

describe("fixture mode", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("is never on in Vercel production", () => {
    vi.stubEnv("GSC_FIXTURES", "1");
    expect(gscFixturesEnabled()).toBe(true);
    vi.stubEnv("VERCEL_ENV", "production");
    expect(gscFixturesEnabled()).toBe(false);
  });
});

describe("Search Console properties", () => {
  const sites: GscSite[] = [
    { siteUrl: "https://www.shop.example/", permissionLevel: "siteOwner" },
    { siteUrl: "https://unverified.example/", permissionLevel: "siteUnverifiedUser" },
    { siteUrl: "sc-domain:shop.example", permissionLevel: "siteFullUser" },
    { siteUrl: "https://blog.another.example/", permissionLevel: "siteRestrictedUser" },
  ];

  it("hides unverified properties and lists domain properties first", () => {
    expect(usableSites(sites).map((s) => s.siteUrl)).toEqual([
      "sc-domain:shop.example",
      "https://blog.another.example/",
      "https://www.shop.example/",
    ]);
  });

  it("prefers the domain property", () => {
    expect(preferredSite(sites)?.siteUrl).toBe("sc-domain:shop.example");
    expect(preferredSite([sites[0]])?.siteUrl).toBe("https://www.shop.example/");
    expect(preferredSite([sites[1]])).toBeNull();
  });

  it("derives hosts, names and labels", () => {
    expect(hostOf("sc-domain:Shop.Example")).toBe("shop.example");
    expect(hostOf("https://www.shop.example/de/")).toBe("www.shop.example");
    expect(defaultSiteName("https://www.shop.example/")).toBe("shop.example");
    expect(describeProperty("https://www.shop.example/").label).toBe("www.shop.example");
    expect(describeProperty("sc-domain:shop.example").hint).toMatch(/every subdomain/);
  });
});

describe("OAuth state cookie", () => {
  it("accepts only the matching state and keeps next on-site", () => {
    const cookie = serializeState("s3cr3t", "/settings");
    expect(checkState(cookie, "s3cr3t")).toEqual({ next: "/settings" });
    expect(checkState(cookie, "other!")).toBeNull();
    expect(checkState(cookie, "s3cr3")).toBeNull();
    expect(checkState(undefined, "s3cr3t")).toBeNull();
    expect(checkState("{bad json", "s3cr3t")).toBeNull();
    expect(checkState(serializeState("x", "https://evil.example/"), "x")).toEqual({ next: "/onboarding" });
    expect(checkState(serializeState("x", "//evil.example"), "x")).toEqual({ next: "/onboarding" });
  });
});

describe("brand matching", () => {
  it("normalizes terms", () => {
    expect(normalizeTerm("  Café-Crème!! ")).toBe("cafe creme");
    expect(cleanBrandTerms(["Leaf & Kettle", "leaf  kettle", "", "a"])).toEqual(["leaf kettle"]);
  });

  it("matches whole words and squashed spellings, not fragments", () => {
    const terms = ["leaf and kettle"];
    expect(isBranded("Leaf and Kettle opening hours", terms)).toBe(true);
    expect(isBranded("leafandkettle discount", terms)).toBe(true);
    expect(isBranded("loose leaf tea", terms)).toBe(false);
    expect(isBranded("best kettle", terms)).toBe(false);
    expect(isBranded("anything", [])).toBe(false);
    expect(isBranded("ace hardware", ["ace"])).toBe(true);
    expect(isBranded("space heater", ["ace"])).toBe(false);
  });

  it("suggests terms from the domain", () => {
    expect(suggestBrandTerms("www.leaf-and-kettle.co.uk")).toEqual(["leaf and kettle", "leafandkettle"]);
    expect(suggestBrandTerms("leafandkettle.example")).toEqual(["leafandkettle"]);
    expect(suggestBrandTerms("blog.abc.com")).toEqual(["abc"]);
    expect(suggestBrandTerms("shop.example.com.au")).toEqual(["example"]);
  });
});

describe("backfill windows", () => {
  it("uses Pacific Time for today", () => {
    // 05:00 UTC on Dec 19 is still Dec 18 in California.
    expect(pacificToday(new Date("2026-12-19T05:00:00Z"))).toBe("2026-12-18");
    expect(pacificToday(new Date("2026-12-19T09:00:00Z"))).toBe("2026-12-19");
  });

  it("clamps month arithmetic", () => {
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(addMonths("2024-03-31", -1)).toBe("2024-02-29");
    expect(addMonths("2026-12-18", -16)).toBe("2025-08-18");
  });

  it("starts with the last 28 days, then covers 16 months without gaps or overlaps", () => {
    const today = "2026-12-18";
    const w = backfillWindows(today);
    expect(w[0]).toEqual({ key: "recent", start: "2026-11-20", end: "2026-12-17" });
    for (let i = 1; i < w.length; i++) {
      expect(w[i].end).toBe(addDays(w[i - 1].start, -1));
      expect(w[i].start <= w[i].end).toBe(true);
      expect(w[i].start.slice(0, 7)).toBe(w[i].end.slice(0, 7));
    }
    expect(w.at(-1)!.start).toBe(addMonths(today, -16));
    expect(w.length).toBeGreaterThanOrEqual(16);
    expect(w.length).toBeLessThanOrEqual(18);
    expect(new Set(w.map((x) => x.key)).size).toBe(w.length);
  });
});
