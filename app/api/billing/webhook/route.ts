// Billing provider webhook; the only code path that changes a plan (blueprint §11). Implemented in Prompt 10.
export async function POST() {
  return Response.json({ error: "Not implemented yet" }, { status: 501 });
}
