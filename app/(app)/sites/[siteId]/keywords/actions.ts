"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { getPlan } from "@/lib/onboarding";
import { PLAN_COPY, PLANS } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type TrackResult = { ok: true } | { ok: false; message: string };

const input = z.object({ siteId: z.uuid(), keywordId: z.string().regex(/^\d{1,18}$/), tracked: z.boolean() });

/**
 * Star or unstar a keyword. Ownership is checked with the viewer's own (RLS) client; the change itself runs in
 * set_keyword_tracked, which locks the site so the plan limit holds even with two clicks at once.
 */
export async function setTracked(siteId: string, keywordId: string, tracked: boolean): Promise<TrackResult> {
  const parsed = input.safeParse({ siteId, keywordId, tracked });
  if (!parsed.success) return { ok: false, message: "That keyword couldn't be updated." };
  const user = await getUser();
  if (!user) return { ok: false, message: "Your session ended. Sign in again to track keywords." };

  const supabase = await createClient();
  const { data: site } = await supabase.from("websites").select("id").eq("id", parsed.data.siteId).maybeSingle();
  if (!site) return { ok: false, message: "We couldn't find that website." };

  const plan = await getPlan(user.id);
  const limit = PLANS[plan].trackedKeywords;
  const { data, error } = await createAdminClient().rpc("set_keyword_tracked", {
    p_website: parsed.data.siteId,
    p_keyword: Number(parsed.data.keywordId),
    p_tracked: parsed.data.tracked,
    p_limit: limit,
  });
  if (error) return { ok: false, message: "We couldn't save that. Please try again." };
  if (data === "limit") {
    return { ok: false, message: `Your ${PLAN_COPY[plan].name} plan tracks up to ${limit} keywords per website. Unstar one first, or upgrade for more.` };
  }
  if (data !== "ok") return { ok: false, message: "We couldn't find that keyword." };
  refresh();
  return { ok: true };
}
