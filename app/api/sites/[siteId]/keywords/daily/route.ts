import { keywordDaily } from "@/lib/keyword-data";
import { parseKeywordParams } from "@/lib/keywords";
import { resolveSiteView } from "@/lib/site-page";
import { getSiteForViewer } from "@/lib/sites";

/** Days for one query or page in the selected range: the Keywords row drawer. The demo is public; the rest is RLS. */
export async function GET(request: Request, { params }: RouteContext<"/api/sites/[siteId]/keywords/daily">) {
  const { siteId } = await params;
  const sp = new URL(request.url).searchParams;
  const site = await getSiteForViewer(siteId);
  const view = site && resolveSiteView(site, sp);
  const id = sp.get("id");
  if (!view || !id || id.length > 2048) return Response.json({ error: "Not found" }, { status: 404 });
  const days = await keywordDaily(view.site, parseKeywordParams(sp).tab, id, view.range.start, view.range.end);
  if (!days) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ days }, { headers: { "Cache-Control": "private, no-store" } });
}
