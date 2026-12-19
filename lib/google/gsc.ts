import "server-only";
import { FIXTURE_SITES, fixtureQueryRows } from "@/lib/google/fixtures";
import { gscFixturesEnabled } from "@/lib/google/mode";
import type { GscSite } from "@/lib/google/sites";

/** Search Console client (blueprint §4.3). In fixture mode every call returns built-in sample data. */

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
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json", ...init?.headers },
    signal: AbortSignal.timeout(30_000),
  });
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

export type SearchAnalyticsRow = { keys: string[]; clicks: number; impressions: number; ctr: number; position: number };

export type SearchAnalyticsQuery = {
  startDate: string;
  endDate: string;
  dimensions: ("date" | "query" | "page" | "country" | "device")[];
  rowLimit?: number;
};

const PAGE = 25_000;

/**
 * The one function all performance data comes through. Pages with `startRow` until Google returns a short page.
 * `rowLimit` below 25,000 fetches a single page (Google sorts by clicks, descending).
 */
export async function searchAnalytics(accessToken: string, siteUrl: string, q: SearchAnalyticsQuery): Promise<SearchAnalyticsRow[]> {
  if (gscFixturesEnabled()) {
    if (q.dimensions.length === 1 && q.dimensions[0] === "query") return fixtureQueryRows().slice(0, q.rowLimit ?? PAGE);
    throw new Error(`Fixture data for dimensions [${q.dimensions.join(", ")}] arrives with the sync engine`);
  }
  const path = `/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
  const limit = Math.min(q.rowLimit ?? PAGE, PAGE);
  const rows: SearchAnalyticsRow[] = [];
  for (let startRow = 0; ; startRow += PAGE) {
    const json = await call<{ rows?: SearchAnalyticsRow[] }>(accessToken, path, {
      method: "POST",
      body: JSON.stringify({ startDate: q.startDate, endDate: q.endDate, dimensions: q.dimensions, type: "web", dataState: "all", rowLimit: limit, startRow }),
    });
    rows.push(...(json.rows ?? []));
    if (!json.rows || json.rows.length < PAGE || limit < PAGE) return rows;
  }
}
