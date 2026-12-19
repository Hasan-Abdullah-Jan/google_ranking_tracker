/**
 * Keywords page state. Everything lives in the URL (?tab=pages&q=tea&pos=page2&sort=position&dir=asc&page=3), so
 * views can be shared and the CSV export reproduces exactly what's on screen. Pure: safe on server and client.
 */

export const KEYWORD_TABS = ["queries", "pages"] as const;
export type KeywordTab = (typeof KEYWORD_TABS)[number];

export const POSITION_BUCKETS = [
  { id: "top3", label: "1–3" },
  { id: "page1", label: "4–10" },
  { id: "page2", label: "11–20" },
  { id: "beyond", label: "21+" },
] as const;
export type PositionBucket = (typeof POSITION_BUCKETS)[number]["id"];

export const BRAND_FILTERS = [
  { id: "all", label: "All searches" },
  { id: "nonbranded", label: "Non-brand" },
  { id: "branded", label: "Brand only" },
] as const;
export type BrandFilter = (typeof BRAND_FILTERS)[number]["id"];

export const SORT_KEYS = ["label", "clicks", "impressions", "ctr", "position", "clicks_change", "position_change"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type SortDir = "asc" | "desc";

export const PAGE_SIZE = 50;
export const SPARK_DAYS = 28;
export const EXPORT_MAX_ROWS = 10_000;
export const SEARCH_MAX_LENGTH = 100;

export type KeywordParams = {
  tab: KeywordTab;
  q: string | null;
  /** Queries only. */
  tracked: boolean;
  /** Queries only. */
  brand: BrandFilter;
  pos: PositionBucket | null;
  sort: SortKey;
  dir: SortDir;
  /** 1-based. */
  page: number;
};

/** The natural first click on a column: best position first, A→Z for text, biggest first for the rest. */
export function defaultDir(sort: SortKey): SortDir {
  return sort === "position" || sort === "label" ? "asc" : "desc";
}

export const DEFAULT_PARAMS: KeywordParams = { tab: "queries", q: null, tracked: false, brand: "all", pos: null, sort: "clicks", dir: "desc", page: 1 };

type Raw = Record<string, string | string[] | undefined> | URLSearchParams;

function first(raw: Raw, key: string): string | undefined {
  if (raw instanceof URLSearchParams) return raw.get(key) ?? undefined;
  const v = raw[key];
  return Array.isArray(v) ? v[0] : v;
}

function oneOf<T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined {
  return allowed.find((a) => a === value);
}

/** Never throws: anything unknown falls back to the default, so a hand-edited URL still shows a page. */
export function parseKeywordParams(raw: Raw): KeywordParams {
  const tab = oneOf(first(raw, "tab"), KEYWORD_TABS) ?? "queries";
  const sort = oneOf(first(raw, "sort"), SORT_KEYS) ?? "clicks";
  const q = (first(raw, "q") ?? "").trim().replace(/\s+/g, " ").slice(0, SEARCH_MAX_LENGTH);
  const page = Number.parseInt(first(raw, "page") ?? "1", 10);
  const queries = tab === "queries";
  return {
    tab,
    q: q || null,
    tracked: queries && first(raw, "tracked") === "1",
    brand: (queries && oneOf(first(raw, "brand"), BRAND_FILTERS.map((b) => b.id))) || "all",
    pos: oneOf(first(raw, "pos"), POSITION_BUCKETS.map((b) => b.id)) ?? null,
    sort,
    dir: oneOf(first(raw, "dir"), ["asc", "desc"] as const) ?? defaultDir(sort),
    page: Number.isFinite(page) && page >= 1 ? Math.min(page, 10_000) : 1,
  };
}

/**
 * Query string for a view, keeping other params (range, compare) and dropping defaults so URLs stay short.
 * Changing anything but the page goes back to page 1.
 */
export function keywordHref(path: string, current: URLSearchParams | string, params: KeywordParams): string {
  const sp = new URLSearchParams(current);
  for (const key of ["tab", "q", "tracked", "brand", "pos", "sort", "dir", "page"]) sp.delete(key);
  if (params.tab !== "queries") sp.set("tab", params.tab);
  if (params.q) sp.set("q", params.q);
  if (params.tracked && params.tab === "queries") sp.set("tracked", "1");
  if (params.brand !== "all" && params.tab === "queries") sp.set("brand", params.brand);
  if (params.pos) sp.set("pos", params.pos);
  if (params.sort !== "clicks") sp.set("sort", params.sort);
  if (params.dir !== defaultDir(params.sort)) sp.set("dir", params.dir);
  if (params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Clicking a column header: same column flips direction, a new column starts at its natural direction. */
export function sortParams(params: KeywordParams, sort: SortKey): KeywordParams {
  const dir = params.sort === sort ? (params.dir === "asc" ? "desc" : "asc") : defaultDir(sort);
  return { ...params, sort, dir, page: 1 };
}

/** Spreadsheet apps run cells that start with = + - @ as formulas. Search queries are typed by strangers. */
export function csvCell(value: string | number | boolean | null): string {
  if (value === null) return "";
  if (typeof value !== "string") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: (string | number | boolean | null)[][]): string {
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
