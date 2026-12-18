/**
 * Deterministic demo data for a fictional shop on a reserved `.example` domain. It drives the app shell
 * until real Search Console data is wired in (Prompts 4–5), and later the public /demo dashboard.
 * Deterministic on purpose: a seeded generator and a fixed anchor date keep server and client renders
 * identical, which Cache Components prerendering requires.
 */
import { addDays, daysBetween } from "@/lib/dates";
import type { DailyRow } from "@/lib/metrics";

export type Site = {
  id: string;
  name: string;
  domain: string;
  /** Newest date with any Search Console data. */
  latestDataDate: string;
  /** Newest date with finalized data; later days are provisional. */
  finalDataDate: string;
  lastSyncedAt: string;
  isDemo: boolean;
};

export const DEMO_SITE: Site = {
  id: "demo",
  name: "Leaf & Kettle",
  domain: "leafandkettle.example",
  latestDataDate: "2026-12-15",
  finalDataDate: "2026-12-13",
  lastSyncedAt: "2026-12-18T06:20:00Z",
  isDemo: true,
};

/** Every site the current user can open. Replaced by a Supabase query in Prompt 3. */
export function listSites(): Site[] {
  return [DEMO_SITE];
}

export function getSite(id: string): Site | null {
  return listSites().find((s) => s.id === id) ?? null;
}

/** mulberry32: tiny, fast, deterministic PRNG. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rough CTR for a position, used only to make the demo look like real search data. */
function ctrForPosition(position: number): number {
  return Math.max(0.004, 0.32 * Math.pow(position, -0.95));
}

const HISTORY_DAYS = 16 * 31;

function generateDaily(site: Site): DailyRow[] {
  const rand = seeded(20261215);
  const first = addDays(site.latestDataDate, -(HISTORY_DAYS - 1));
  const rows: DailyRow[] = [];
  for (let i = 0; i < HISTORY_DAYS; i++) {
    const date = addDays(first, i);
    const progress = i / HISTORY_DAYS;
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const weekFactor = weekday === 0 || weekday === 6 ? 0.74 : 1;
    // Slow growth, a seasonal bump in late autumn, and a dip mid-history (a "core update").
    const season = 1 + 0.18 * Math.sin(((i + 60) / 365) * 2 * Math.PI);
    const dip = i > 300 && i < 330 ? 0.82 : 1;
    const noise = 0.9 + rand() * 0.2;
    const provisional = date > site.finalDataDate;
    const partial = provisional ? 0.85 : 1; // fresh days are still incomplete
    const impressions = Math.round(900 * (1 + progress * 0.9) * season * dip * weekFactor * noise * partial);
    const position = Math.max(3.2, 15.5 - progress * 6.2 + (rand() - 0.5) * 1.4 + (dip < 1 ? 1.5 : 0));
    const clicks = Math.round(impressions * ctrForPosition(position) * (0.85 + rand() * 0.3));
    rows.push({ date, clicks, impressions, position: Math.round(position * 10) / 10, provisional });
  }
  return rows;
}

const dailyCache = new Map<string, DailyRow[]>();

/** Daily site totals for an inclusive date range (dates outside the 16-month history are simply absent). */
export function getDailyPerformance(site: Site, start: string, end: string): DailyRow[] {
  let all = dailyCache.get(site.id);
  if (!all) {
    all = generateDaily(site);
    dailyCache.set(site.id, all);
  }
  const first = all[0].date;
  const from = Math.max(0, daysBetween(first, start));
  const to = daysBetween(first, end);
  return to < 0 ? [] : all.slice(from, to + 1);
}

export type KeywordRow = {
  id: number;
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  /** Positive = clicks gained vs previous period. */
  clicksChange: number;
  /** Positive = moved up. */
  positionChange: number | null;
  isTracked: boolean;
  isBranded: boolean;
};

const QUERIES: [string, number, number][] = [
  // query, 28-day impressions, position
  ["leaf and kettle", 1840, 1.2],
  ["loose leaf green tea", 6420, 4.8],
  ["best oolong tea", 5210, 8.9],
  ["how to brew matcha", 9800, 11.4],
  ["earl grey loose leaf", 3120, 3.6],
  ["cast iron teapot", 7400, 14.2],
  ["chamomile tea benefits", 12600, 17.8],
  ["white tea vs green tea", 4380, 9.6],
  ["tea gift set", 5980, 6.1],
  ["rooibos tea caffeine", 3360, 12.7],
  ["sencha tea", 2870, 7.3],
  ["leaf and kettle discount code", 640, 1.4],
  ["jasmine pearls", 2150, 5.2],
  ["gongfu tea set", 1730, 19.4],
  ["darjeeling first flush", 1980, 8.2],
  ["puerh tea cake", 1460, 10.9],
  ["tea infuser bottle", 6900, 23.5],
  ["iced tea recipe", 15200, 28.1],
  ["genmaicha", 1220, 6.8],
  ["hojicha latte", 2340, 9.1],
];

export function getKeywords(): KeywordRow[] {
  const rand = seeded(7);
  return QUERIES.map(([query, impressions, position], i) => {
    const ctr = ctrForPosition(position) * (0.8 + rand() * 0.4);
    const clicks = Math.round(impressions * ctr);
    const swing = rand() - 0.4;
    return {
      id: i + 1,
      query,
      impressions,
      clicks,
      ctr: clicks / impressions,
      position,
      clicksChange: Math.round(clicks * swing * 0.6),
      // previous = position + change, and nothing ranks above 1.
      positionChange: Math.max(Math.round(swing * 40) / 10, Math.round((1 - position) * 10) / 10),
      isTracked: i < 6,
      isBranded: query.startsWith("leaf and kettle"),
    };
  });
}

export type Opportunity = {
  id: string;
  kind: "striking_distance" | "low_ctr" | "decline" | "cannibalization" | "not_indexed" | "audit";
  title: string;
  why: string;
  howToFix: string;
  /** Estimated extra clicks per 28 days. */
  impactClicks: number;
  page: string;
};

export function getOpportunities(): Opportunity[] {
  return [
    {
      id: "o1",
      kind: "striking_distance",
      title: "“how to brew matcha” is close to page one",
      why: "Average position 11.4 with 9,800 impressions in 28 days. Most of those searchers never scroll to page two.",
      howToFix: "Use the exact phrase in the title and H1 of /guides/matcha, add a step-by-step section, and link to it from the matcha product pages.",
      impactClicks: 640,
      page: "/guides/matcha",
    },
    {
      id: "o2",
      kind: "low_ctr",
      title: "People see “cast iron teapot” but rarely click",
      why: "CTR is 1.1%; pages at this position usually get about 2.5%.",
      howToFix: "Rewrite the title and meta description of /teaware/cast-iron to promise something specific: price, size range, or free shipping.",
      impactClicks: 210,
      page: "/teaware/cast-iron",
    },
    {
      id: "o3",
      kind: "decline",
      title: "/blog/chamomile-benefits lost 31% of its clicks",
      why: "Down from 412 to 284 clicks vs the previous 28 days, mostly on “chamomile tea benefits”.",
      howToFix: "Check whether the page changed, refresh the content with recent sources, and compare it with the pages now ranking above it.",
      impactClicks: 128,
      page: "/blog/chamomile-benefits",
    },
    {
      id: "o4",
      kind: "audit",
      title: "12 product pages have no meta description",
      why: "Google writes its own snippet for these pages, which usually performs worse than a written one.",
      howToFix: "Add a one-sentence description to each product: what it is, what it tastes like, and why to buy here.",
      impactClicks: 60,
      page: "/products",
    },
  ];
}
