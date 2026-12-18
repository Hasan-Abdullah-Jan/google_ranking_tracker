// Queue worker called by pg_cron with Bearer CRON_SECRET (blueprint §5.1). Implemented in Prompt 4.
export async function POST() {
  return Response.json({ error: "Not implemented yet" }, { status: 501 });
}
