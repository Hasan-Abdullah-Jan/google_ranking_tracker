import { resolveComparison } from "@/lib/dates";
import { listKeywords } from "@/lib/keyword-data";
import { EXPORT_MAX_ROWS, parseKeywordParams, toCsv } from "@/lib/keywords";
import { resolveSiteView } from "@/lib/site-page";
import { getSiteForViewer } from "@/lib/sites";

/** The Keywords table as CSV: same tab, range, comparison, filters and order as on screen, every page (up to 10k rows). */
export async function GET(request: Request, { params }: RouteContext<"/api/sites/[siteId]/keywords/export">) {
  const { siteId } = await params;
  const sp = new URL(request.url).searchParams;
  const site = await getSiteForViewer(siteId);
  const view = site && resolveSiteView(site, sp);
  if (!view) return new Response("Not found", { status: 404 });

  const kp = parseKeywordParams(sp);
  const comparison = resolveComparison(view.range, view.comparison);
  const { rows } = await listKeywords(view.site, kp, view.range, comparison, { limit: EXPORT_MAX_ROWS, offset: 0, sparkStart: null });

  const queries = kp.tab === "queries";
  const header = [queries ? "Query" : "Page", "Clicks", "Impressions", "CTR (%)", "Position", `Clicks change vs ${comparison.label}`, "Positions moved up"];
  if (queries) header.push("Tracked", "Brand");
  const body = rows.map((r) => {
    const line: (string | number | boolean | null)[] = [
      r.label,
      r.clicks,
      r.impressions,
      r.ctr === null ? null : Math.round(r.ctr * 10000) / 100,
      r.position,
      r.clicksChange,
      r.positionChange,
    ];
    if (queries) line.push(r.isTracked ? "yes" : "no", r.isBranded ? "yes" : "no");
    return line;
  });

  const filename = `${view.site.domain}-${kp.tab}-${view.range.start}-to-${view.range.end}.csv`.replace(/[^a-z0-9.-]/gi, "-");
  return new Response("\uFEFF" + toCsv([header, ...body]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
