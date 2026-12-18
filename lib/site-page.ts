import { notFound } from "next/navigation";
import { getSite, type Site } from "@/lib/demo/data";
import { getPreset, parseRange, resolveRange, type RangePreset, type ResolvedRange } from "@/lib/dates";

type Params = Promise<{ siteId: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Resolves the site and the selected date range for a site page. 404s on unknown sites. */
export async function loadSitePage({ params, searchParams }: { params: Params; searchParams?: SearchParams }): Promise<{
  site: Site;
  range: ResolvedRange;
  preset: RangePreset;
}> {
  const { siteId } = await params;
  const site = getSite(siteId);
  if (!site) notFound();
  const sp = searchParams ? await searchParams : {};
  const id = parseRange(sp.range);
  return { site, range: resolveRange(id, site.latestDataDate), preset: getPreset(id) };
}
