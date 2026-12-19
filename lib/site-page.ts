import "server-only";
import { notFound } from "next/navigation";
import { getPreset, parseComparison, parseRange, resolveRange, type Comparison, type RangePreset, type ResolvedRange } from "@/lib/dates";
import { getSiteForViewer } from "@/lib/sites";
import type { Site } from "@/lib/site-types";

type Params = Promise<{ siteId: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** A site with at least one day of Search Console data. */
export type SiteWithData = Site & { latestDataDate: string };

export type SitePage =
  /** Data is ready: the demo, or (on pages that read real data) a site whose first sync has landed. */
  | { ready: true; site: SiteWithData; range: ResolvedRange; preset: RangePreset; comparison: Comparison }
  /** A real site still waiting for data, or a page that doesn't read real data yet. */
  | { ready: false; site: Site };

/**
 * Resolves the site the viewer may open, the selected range (ending at the site's newest data, never today)
 * and the comparison mode. 404s on unknown or foreign sites. `live: true` marks pages that read real data;
 * the others show real sites as pending.
 */
export async function loadSitePage(
  { params, searchParams }: { params: Params; searchParams?: SearchParams },
  { live = false }: { live?: boolean } = {},
): Promise<SitePage> {
  const { siteId } = await params;
  const site = await getSiteForViewer(siteId);
  if (!site) notFound();
  const latest = site.latestDataDate;
  if (!latest || (!site.isDemo && !live)) return { ready: false, site };
  const sp = searchParams ? await searchParams : {};
  const id = parseRange(sp.range);
  return {
    ready: true,
    site: { ...site, latestDataDate: latest },
    range: resolveRange(id, latest),
    preset: getPreset(id),
    comparison: parseComparison(sp.compare),
  };
}
