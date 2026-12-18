import { NextResponse, type NextRequest } from "next/server";
import { getHomePath, getUser } from "@/lib/auth";
import { loginUrl } from "@/lib/auth-paths";
import { isSiteSegment } from "@/lib/nav";

/**
 * `/app` is "take me to my dashboard": the user's first website, or onboarding if they have none yet.
 * `/app?to=keywords` opens that section. Sign-in, the logo and site-less sidebar links all point here.
 */
export async function GET(request: NextRequest) {
  const to = request.nextUrl.searchParams.get("to");
  const segment = isSiteSegment(to) ? to : "overview";
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL(loginUrl(request.nextUrl.pathname + request.nextUrl.search), request.url));
  return NextResponse.redirect(new URL(await getHomePath(segment), request.url));
}
