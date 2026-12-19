import "server-only";
import { FIXTURE_SITES, fixtureSearchAnalytics, fixtureSitemaps } from "@/lib/google/fixtures";
import { gscFixturesEnabled } from "@/lib/google/mode";
import type { GscSite } from "@/lib/google/sites";
import { pacificToday } from "@/lib/gsc-dates";

/** Search Console client (blueprint §4.3). In fixture mode every call answers from lib/google/fixtures. */

const API = "https://www.googleapis.com/webmasters/v3";

/** Google is busy (429) or failing (5xx): the job runner retries later with backoff. */
export class RetryableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RetryableError";
  }
}

export class GscError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "GscError";
  }
}

async function call<T>(accessToken: string, path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json", ...init?.headers },
      signal: AbortSignal.timeout(25_000),
    });
  } catch (err) {
    throw new RetryableError(`GSC unreachable: ${err instanceof Error ? err.message : err}`);
  }
  if (res.status === 429 || res.status >= 500) throw new RetryableError(`GSC ${res.status}`);
  if (!res.ok) throw new GscError(`GSC ${res.status}: ${(await res.text()).slice(0, 300)}`, res.status);
  return (await res.json()) as T;
}

/** Every property the Google account can see, including unverified ones (filter with usableSites). */
export async function listSites(accessToken: string): Promise<GscSite[]> {
  if (gscFixturesEnabled()) return FIXTURE_SITES;
  const json = await call<{ siteEntry?: GscSite[] }>(accessToken, "/sites");
  return json.siteEntry ?? [];
}

/** Sitemaps submitted for the property (crawler seeds). */
export async function listSitemaps(accessToken: string, siteUrl: string): Promise<{ path: string }[]> {
  if (gscFixturesEnabled()) return fixtureSitemaps(siteUrl);
  const json = await call<{ sitemap?: { path: string }[] }>(accessToken, `/sites/${encodeURIComponent(siteUrl)}/sitemaps`);
  return (json.sitemap ?? []).map((s) => ({ path: s.path }));
}

export type SearchAnalyticsRow = { keys: string[]; clicks: number; impressions: number; ctr: number; position: number };

export type SearchAnalyticsQuery = {
  startDate: string;
  endDate: string;
  dimensions: ("date" | "query" | "page")[];
  rowLimit?: number;
};

export type SearchAnalyticsResult = {
  rows: SearchAnalyticsRow[];
  /** First day whose numbers may still change (only reported when grouping by date). */
  firstIncompleteDate: string | null;
};

const PAGE = 25_000;

/**
 * The one function all performance data comes through (blueprint §4.3). `dataState: "all"` includes fresh days;
 * pages with `startRow` until Google returns a short page. `rowLimit` below 25,000 fetches a single page
 * (Google sorts by clicks, descending).
 */
export async function searchAnalytics(accessToken: string, siteUrl: string, q: SearchAnalyticsQuery): Promise<SearchAnalyticsResult> {
  if (gscFixturesEnabled()) return fixtureSearchAnalytics(siteUrl, q, pacificToday());
  const path = `/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
  const limit = Math.min(q.rowLimit ?? PAGE, PAGE);
  const rows: SearchAnalyticsRow[] = [];
  let firstIncompleteDate: string | null = null;
  for (let startRow = 0; ; startRow += PAGE) {
    const json = await call<{ rows?: SearchAnalyticsRow[]; metadata?: { first_incomplete_date?: string } }>(accessToken, path, {
      method: "POST",
      body: JSON.stringify({ startDate: q.startDate, endDate: q.endDate, dimensions: q.dimensions, type: "web", dataState: "all", rowLimit: limit, startRow }),
    });
    rows.push(...(json.rows ?? []));
    firstIncompleteDate ??= json.metadata?.first_incomplete_date ?? null;
    if (!json.rows || json.rows.length < PAGE || limit < PAGE) return { rows, firstIncompleteDate };
  }
}
