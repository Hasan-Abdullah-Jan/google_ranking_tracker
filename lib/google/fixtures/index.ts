import { getKeywords } from "@/lib/demo/data";
import { addDays, daysBetween } from "@/lib/dates";
import { addMonths } from "@/lib/gsc-dates";
import type { GscSite } from "@/lib/google/sites";

/**
 * Sample Search Console account for fixture mode (GSC_FIXTURES=1): the demo's fictional tea shop on reserved
 * `.example` domains, plus the cases onboarding must handle (a URL-prefix duplicate, a second site, and an
 * unverified property that must stay hidden).
 *
 * Performance data is generated, not stored: deterministic for a given site, date and query, always ending
 * yesterday (Pacific Time) and reaching back 16 months like the real API. It is internally consistent, so
 * [date] totals are larger than the sum of [date, query] rows (Google hides rare queries) and the two newest days
 * are "incomplete", as with `dataState: "all"`.
 */
export const FIXTURE_SITES: GscSite[] = [
  { siteUrl: "https://www.leafandkettle.example/", permissionLevel: "siteOwner" },
  { siteUrl: "sc-domain:leafandkettle.example", permissionLevel: "siteOwner" },
  { siteUrl: "https://blog.copperandsteam.example/", permissionLevel: "siteFullUser" },
  { siteUrl: "https://unverified.example/", permissionLevel: "siteUnverifiedUser" },
];

export type FixtureRow = { keys: string[]; clicks: number; impressions: number; ctr: number; position: number };
export type FixtureDimension = "date" | "query" | "page";

/** FNV-1a → [0, 1). Same input, same number, on every machine. */
function hash01(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

const PRODUCTS = [
  "green tea", "oolong", "matcha", "chai", "rooibos", "earl grey", "jasmine tea", "white tea", "pu erh", "sencha",
  "genmaicha", "hojicha", "darjeeling", "assam", "ceylon tea", "herbal tea", "mint tea", "chamomile", "hibiscus tea", "ginger tea",
];
const PATTERNS = [
  "best {}", "organic {}", "loose leaf {}", "buy {}", "benefits of {}", "how to brew {}", "caffeine in {}", "cheap {}",
  "{} gift", "{} near me", "{} uk", "decaf {}", "iced {}", "{} vs coffee", "{} recipe", "{} side effects", "{} taste",
  "{} sampler", "{} subscription", "{} bags",
];

const slug = (text: string) => text.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

type CatalogQuery = { query: string; path: string; impressionsPerDay: number; position: number; branded: boolean; drift: number };

/** ~420 queries: the demo's head terms (same numbers as the demo dashboard) plus a long tail. */
const CATALOG: CatalogQuery[] = (() => {
  const head = getKeywords().map((k) => ({
    query: k.query,
    path: k.isBranded ? "/" : k.query.includes(" vs ") || k.query.startsWith("how") ? `/blog/${slug(k.query)}` : `/tea/${slug(k.query)}`,
    impressionsPerDay: k.impressions / 28,
    position: k.position,
    branded: k.isBranded,
    drift: hash01(`drift:${k.query}`) - 0.5,
  }));
  const seen = new Set(head.map((q) => q.query));
  const tail: CatalogQuery[] = [];
  for (const product of PRODUCTS) {
    for (const pattern of PATTERNS) {
      const query = pattern.replace("{}", product);
      if (seen.has(query)) continue;
      const r = hash01(query);
      tail.push({
        query,
        path: pattern.startsWith("how") || pattern.includes("benefits") ? `/blog/${slug(query)}` : `/tea/${slug(product)}`,
        impressionsPerDay: 0.4 + 30 * r ** 3, // few strong queries, many rare ones
        position: 6 + 55 * hash01(`pos:${query}`),
        branded: false,
        drift: hash01(`drift:${query}`) - 0.5,
      });
    }
  }
  return [...head, ...tail];
})();

function ctrForPosition(position: number, branded: boolean): number {
  return Math.min(0.6, (branded ? 2.2 : 1) * Math.max(0.003, 0.3 * position ** -0.95));
}

/** Per-site constants: the size of the site and where it lives. */
function siteProfile(siteUrl: string) {
  const domainProperty = siteUrl.startsWith("sc-domain:");
  const host = domainProperty ? `www.${siteUrl.slice("sc-domain:".length)}` : new URL(siteUrl).host;
  return {
    origin: `https://${host}`,
    scale: domainProperty ? 1 : 0.55 + hash01(siteUrl) * 0.4, // a URL-prefix property sees part of the traffic
    seed: siteUrl,
  };
}

type DayRow = { query: string; page: string; clicks: number; impressions: number; position: number };

/** Every query that had impressions on one day. */
function queryRowsForDay(siteUrl: string, date: string, today: string): DayRow[] {
  const site = siteProfile(siteUrl);
  const start = addMonths(today, -16);
  const progress = Math.min(1, Math.max(0, daysBetween(start, date) / daysBetween(start, today)));
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const week = weekday === 0 || weekday === 6 ? 0.74 : 1;
  const season = 1 + 0.18 * Math.sin(((daysBetween("2026-01-01", date) + 60) / 365) * 2 * Math.PI);
  const fresh = date >= addDays(today, -2) ? 0.85 : 1; // the newest days are still filling in
  const rows: DayRow[] = [];
  for (const q of CATALOG) {
    const noise = 0.65 + 0.7 * hash01(`${site.seed}|${q.query}|${date}`);
    const growth = 0.55 + 0.45 * progress * (1 + q.drift);
    const expected = q.impressionsPerDay * site.scale * week * season * growth * noise * fresh;
    // Rare queries show up on some days and not others, like real data.
    const impressions = expected >= 1 ? Math.round(expected) : hash01(`seen|${q.query}|${date}`) < expected ? 1 : 0;
    if (impressions === 0) continue;
    const position = Math.max(1, q.position * (1.25 - 0.3 * progress * (1 + q.drift)) * (0.9 + 0.2 * hash01(`p|${q.query}|${date}`)));
    const clicks = Math.round(impressions * ctrForPosition(position, q.branded) * (0.7 + 0.6 * hash01(`c|${q.query}|${date}`)));
    rows.push({ query: q.query, page: `${site.origin}${q.path}`, clicks, impressions, position: Math.round(position * 10) / 10 });
  }
  return rows;
}

type Totals = { clicks: number; impressions: number; weighted: number };
const add = (t: Totals, r: { clicks: number; impressions: number; position: number }) => {
  t.clicks += r.clicks;
  t.impressions += r.impressions;
  t.weighted += r.position * r.impressions;
};
const toRow = (keys: string[], t: Totals): FixtureRow => ({
  keys,
  clicks: t.clicks,
  impressions: t.impressions,
  ctr: t.impressions ? t.clicks / t.impressions : 0,
  position: t.impressions ? Math.round((t.weighted / t.impressions) * 10) / 10 : 0,
});

/**
 * Answers a Search Analytics request from the generator. Supports the dimension sets the app uses:
 * [date], [date, query], [date, page], [query] and [page].
 */
export function fixtureSearchAnalytics(
  siteUrl: string,
  q: { startDate: string; endDate: string; dimensions: FixtureDimension[]; rowLimit?: number },
  today: string,
): { rows: FixtureRow[]; firstIncompleteDate: string | null } {
  const latest = addDays(today, -1);
  const earliest = addMonths(today, -16);
  const from = q.startDate < earliest ? earliest : q.startDate;
  const to = q.endDate > latest ? latest : q.endDate;
  const key = q.dimensions.join(",");
  const groups = new Map<string, { keys: string[]; totals: Totals }>();
  const bump = (keys: string[], r: { clicks: number; impressions: number; position: number }) => {
    const id = keys.join("\u0000");
    let g = groups.get(id);
    if (!g) groups.set(id, (g = { keys, totals: { clicks: 0, impressions: 0, weighted: 0 } }));
    add(g.totals, r);
  };

  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = queryRowsForDay(siteUrl, date, today);
    if (key === "date") {
      // Site totals include hidden (anonymized) queries, so they exceed the sum of query rows.
      const t: Totals = { clicks: 0, impressions: 0, weighted: 0 };
      for (const r of day) add(t, r);
      const hidden = 1.15 + 0.06 * hash01(`hidden|${date}`);
      bump([date], { clicks: Math.round(t.clicks * hidden), impressions: Math.round(t.impressions * hidden), position: t.impressions ? t.weighted / t.impressions : 0 });
    } else if (key === "date,query") {
      for (const r of day) bump([date, r.query], r);
    } else if (key === "date,page") {
      for (const r of day) bump([date, r.page], r);
    } else if (key === "query") {
      for (const r of day) bump([r.query], r);
    } else if (key === "page") {
      for (const r of day) bump([r.page], r);
    } else {
      throw new Error(`Fixture data has no dimensions [${key}]`);
    }
  }

  let rows = [...groups.values()].map((g) => toRow(g.keys, g.totals));
  if (!q.dimensions.includes("date")) rows.sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
  if (q.rowLimit) rows = rows.slice(0, q.rowLimit);
  return { rows, firstIncompleteDate: q.dimensions.includes("date") ? addDays(today, -2) : null };
}

export function fixtureSitemaps(siteUrl: string): { path: string }[] {
  return [{ path: `${siteProfile(siteUrl).origin}/sitemap.xml` }];
}
