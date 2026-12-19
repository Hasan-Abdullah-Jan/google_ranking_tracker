import { DEMO_SITE, getKeywords } from "@/lib/demo/data";
import { addDays, daysBetween } from "@/lib/dates";
import { fixtureSearchAnalytics } from "@/lib/google/fixtures";
import { addMonths } from "@/lib/gsc-dates";
import type { KeywordParams, KeywordTab } from "@/lib/keywords";
import type { DailyRow } from "@/lib/metrics";
import type { KeywordList, KeywordListRow } from "@/lib/keyword-types";

/**
 * The public demo's Keywords page, from the same generator as fixture mode, so it behaves exactly like a real site
 * (ranges, comparisons, filters, sparklines, the row drawer). The 16 months are generated once (~0.3 s) and kept
 * in memory as one array per query; any range is then a few milliseconds of sums.
 * Same rules as get_keywords / get_pages in 20261221000000_keywords.sql (filters, buckets, nulls-last sorting).
 */

const PROPERTY = "sc-domain:leafandkettle.example";
const TODAY = addDays(DEMO_SITE.latestDataDate, 1);
const FIRST_DAY = addMonths(TODAY, -16);
const DAYS = daysBetween(FIRST_DAY, DEMO_SITE.latestDataDate) + 1;

type Series = { label: string; isTracked: boolean; isBranded: boolean; clicks: Float64Array; impressions: Float64Array; weighted: Float64Array };
type Store = Map<string, Series>;

const stores = new Map<KeywordTab, Store>();

function load(tab: KeywordTab): Store {
  const cached = stores.get(tab);
  if (cached) return cached;
  const head = new Map(getKeywords().map((k) => [k.query, k]));
  const { rows } = fixtureSearchAnalytics(
    PROPERTY,
    { startDate: FIRST_DAY, endDate: DEMO_SITE.latestDataDate, dimensions: ["date", tab === "queries" ? "query" : "page"] },
    TODAY,
  );
  const store: Store = new Map();
  for (const r of rows) {
    const [date, label] = r.keys;
    let s = store.get(label);
    if (!s) {
      const k = tab === "queries" ? head.get(label) : undefined;
      s = { label, isTracked: k?.isTracked ?? false, isBranded: k?.isBranded ?? false, clicks: new Float64Array(DAYS), impressions: new Float64Array(DAYS), weighted: new Float64Array(DAYS) };
      store.set(label, s);
    }
    const i = daysBetween(FIRST_DAY, date);
    s.clicks[i] = r.clicks;
    s.impressions[i] = r.impressions;
    s.weighted[i] = r.position * r.impressions;
  }
  stores.set(tab, store);
  return store;
}

function sum(s: Series, start: string, end: string) {
  const from = Math.max(0, daysBetween(FIRST_DAY, start));
  const to = Math.min(DAYS - 1, daysBetween(FIRST_DAY, end));
  let c = 0;
  let i = 0;
  let w = 0;
  for (let d = from; d <= to; d++) {
    c += s.clicks[d];
    i += s.impressions[d];
    w += s.weighted[d];
  }
  return { clicks: c, impressions: i, position: i ? Math.round((w / i) * 10) / 10 : null };
}

const BUCKETS: Record<string, (p: number) => boolean> = {
  top3: (p) => p <= 3,
  page1: (p) => p > 3 && p <= 10,
  page2: (p) => p > 10 && p <= 20,
  beyond: (p) => p > 20,
};

export function demoKeywordList(
  params: KeywordParams,
  current: { start: string; end: string },
  comparison: { start: string; end: string },
  { limit, offset, sparkStart }: { limit: number; offset: number; sparkStart: string | null },
): KeywordList {
  const queries = params.tab === "queries";
  const needle = params.q?.toLowerCase();
  const rows: KeywordListRow[] = [];
  for (const s of load(params.tab).values()) {
    const cur = sum(s, current.start, current.end);
    if (cur.impressions === 0 && !(queries && s.isTracked)) continue;
    if (queries && params.tracked && !s.isTracked) continue;
    if (queries && params.brand !== "all" && s.isBranded !== (params.brand === "branded")) continue;
    if (needle && !s.label.toLowerCase().includes(needle)) continue;
    if (params.pos && (cur.position === null || !BUCKETS[params.pos](cur.position))) continue;
    const prev = sum(s, comparison.start, comparison.end);
    rows.push({
      id: s.label,
      label: s.label,
      isTracked: queries ? s.isTracked : null,
      isBranded: queries ? s.isBranded : null,
      clicks: cur.clicks,
      impressions: cur.impressions,
      ctr: cur.impressions ? Math.round((cur.clicks / cur.impressions) * 1e4) / 1e4 : null,
      position: cur.position,
      clicksChange: cur.clicks - prev.clicks,
      positionChange: prev.position !== null && cur.position !== null ? Math.round((prev.position - cur.position) * 10) / 10 : null,
      spark: null,
    });
  }

  const key = (r: KeywordListRow): number | null =>
    ({ clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position, clicks_change: r.clicksChange, position_change: r.positionChange, label: null })[params.sort];
  const sign = params.dir === "desc" ? -1 : 1;
  rows.sort((a, b) => {
    if (params.sort === "label") return sign * (a.label < b.label ? -1 : a.label > b.label ? 1 : 0);
    const ka = key(a);
    const kb = key(b);
    if (ka !== kb) {
      if (ka === null) return 1; // nulls last either way
      if (kb === null) return -1;
      return sign * (ka - kb);
    }
    return b.clicks - a.clicks || b.impressions - a.impressions || (a.label < b.label ? -1 : 1);
  });

  const page = rows.slice(offset, offset + limit);
  if (sparkStart) {
    const store = load(params.tab);
    for (const r of page) r.spark = demoDaily(store.get(r.id)!, sparkStart, current.end).map((d) => d.clicks);
  }
  return { rows: page, total: rows.length };
}

function demoDaily(s: Series, start: string, end: string): DailyRow[] {
  const out: DailyRow[] = [];
  for (let date = start; date <= end; date = addDays(date, 1)) {
    const i = daysBetween(FIRST_DAY, date);
    const inRange = i >= 0 && i < DAYS;
    const impressions = inRange ? s.impressions[i] : 0;
    out.push({
      date,
      clicks: inRange ? s.clicks[i] : 0,
      impressions,
      position: impressions ? Math.round((s.weighted[i] / impressions) * 10) / 10 : 0,
      provisional: date > DEMO_SITE.finalDataDate,
    });
  }
  return out;
}

/** One row's days for the drawer; null when the demo has no such query or page. */
export function demoKeywordDaily(tab: KeywordTab, id: string, start: string, end: string): DailyRow[] | null {
  const s = load(tab).get(id);
  return s ? demoDaily(s, start, end) : null;
}
