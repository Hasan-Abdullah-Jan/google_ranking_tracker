import "server-only";
import { notFound } from "next/navigation";
import { DEMO_SITE, type DemoSite } from "@/lib/demo/data";
import { getPreset, parseRange, resolveRange, type RangePreset, type ResolvedRange } from "@/lib/dates";
import { getSiteForViewer } from "@/lib/sites";
import type { Site } from "@/lib/site-types";

type Params = Promise<{ siteId: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export type SitePage =
  /** Demo site: data is ready. */
  | { ready: true; site: DemoSite; range: ResolvedRange; preset: RangePreset }
  /** A real site: its metrics arrive with the sync engine (Prompts 4–5). */
  | { ready: false; site: Site };

/** Resolves the site the viewer may open and the selected date range. 404s on unknown or foreign sites. */
export async function loadSitePage({ params, searchParams }: { params: Params; searchParams?: SearchParams }): Promise<SitePage> {
  const { siteId } = await params;
  const site = await getSiteForViewer(siteId);
  if (!site) notFound();
  if (site.id !== DEMO_SITE.id) return { ready: false, site };
  const sp = searchParams ? await searchParams : {};
  const id = parseRange(sp.range);
  return { ready: true, site: DEMO_SITE, range: resolveRange(id, DEMO_SITE.latestDataDate), preset: getPreset(id) };
}
