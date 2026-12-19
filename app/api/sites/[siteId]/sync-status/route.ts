import { getUser } from "@/lib/auth";
import { getSyncStatus } from "@/lib/sync-status";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Polled every 3 s by the import progress card while a site's history is importing. */
export async function GET(_request: Request, { params }: RouteContext<"/api/sites/[siteId]/sync-status">) {
  const { siteId } = await params;
  if (!(await getUser())) return Response.json({ error: "Sign in first" }, { status: 401 });
  const status = UUID.test(siteId) ? await getSyncStatus(siteId) : null;
  if (!status) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(status, { headers: { "Cache-Control": "no-store" } });
}
