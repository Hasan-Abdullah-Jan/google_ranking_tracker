"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { cleanBrandTerms, isBranded, suggestBrandTerms } from "@/lib/brand";
import { getAccessToken } from "@/lib/google/connections";
import { listSites } from "@/lib/google/gsc";
import { TokenRevokedError } from "@/lib/google/oauth";
import { defaultSiteName, hostOf, usableSites } from "@/lib/google/sites";
import { enqueueBackfill } from "@/lib/jobs/enqueue";
import { getPlan, siteLimit } from "@/lib/onboarding";
import { PLANS, PLAN_COPY } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type FormState = { status: "idle" } | { status: "error"; message: string };

const propertySchema = z.object({
  connectionId: z.uuid(),
  siteUrl: z.string().min(3).max(2048),
});

/**
 * Step 2: add the chosen Search Console property. Never trusts the form: the property must be in the list
 * Google returns for that connection right now, the connection must be the user's, and the plan must allow it.
 */
export async function addWebsite(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/onboarding");
  const [connectionId, ...rest] = String(formData.get("property") ?? "").split("|");
  const parsed = propertySchema.safeParse({ connectionId, siteUrl: rest.join("|") });
  if (!parsed.success) return { status: "error", message: "Choose a website to continue." };
  const { siteUrl } = parsed.data;

  // The connection must belong to this user (RLS returns only their own).
  const supabase = await createClient();
  const { data: connection } = await supabase.from("google_connections").select("id").eq("id", parsed.data.connectionId).maybeSingle();
  if (!connection) return { status: "error", message: "That Google account isn't connected any more. Connect it again." };

  try {
    const sites = usableSites(await listSites(await getAccessToken(connection.id)));
    if (!sites.some((s) => s.siteUrl === siteUrl)) {
      return { status: "error", message: "That property isn't available in this Google account any more. Refresh and pick again." };
    }
  } catch (err) {
    if (err instanceof TokenRevokedError) return { status: "error", message: "Google access was removed. Reconnect Google and try again." };
    return { status: "error", message: "We couldn't reach Google Search Console. Please try again in a moment." };
  }

  const admin = createAdminClient();
  const { data: existing } = await admin.from("websites").select("id").eq("user_id", user.id).eq("gsc_site_url", siteUrl).maybeSingle();
  if (existing) redirect(`/onboarding/${existing.id}`);

  const { plan, used, limit } = await siteLimit(user.id);
  if (used >= limit) {
    return {
      status: "error",
      message: `Your ${PLAN_COPY[plan].name} plan includes ${limit} website${limit === 1 ? "" : "s"}. Remove one in Settings, or upgrade to add more.`,
    };
  }

  const host = hostOf(siteUrl);
  const { data: website, error } = await admin
    .from("websites")
    .insert({
      user_id: user.id,
      connection_id: connection.id,
      gsc_site_url: siteUrl,
      domain: host,
      name: defaultSiteName(siteUrl),
      brand_terms: suggestBrandTerms(host),
    })
    .select("id")
    .single();
  if (error) return { status: "error", message: "We couldn't add that website. Please try again." };

  await enqueueBackfill(website.id, PLANS[plan].historyDays);
  redirect(`/onboarding/${website.id}`);
}

const setupSchema = z.object({
  brandTerms: z.string().max(500),
  keywords: z.array(z.string().trim().min(1).max(200)).max(1000),
  custom: z.string().max(4000),
});

/** Step 3: brand terms and tracked keywords, then on to the dashboard. */
export async function finishSetup(websiteId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser(`/onboarding/${websiteId}`);
  const parsed = setupSchema.safeParse({
    brandTerms: formData.get("brandTerms") ?? "",
    keywords: formData.getAll("keywords").map(String),
    custom: formData.get("custom") ?? "",
  });
  if (!parsed.success) return { status: "error", message: "Check the form and try again." };

  // Ownership via RLS: only the user's own website comes back.
  const supabase = await createClient();
  const { data: website } = await supabase.from("websites").select("id").eq("id", websiteId).maybeSingle();
  if (!website) return { status: "error", message: "We couldn't find that website." };

  const brandTerms = cleanBrandTerms(parsed.data.brandTerms.split(","));
  const queries = [
    ...new Set(
      [...parsed.data.keywords, ...parsed.data.custom.split(/[\n,]/)]
        .map((q) => q.trim().toLowerCase().replace(/\s+/g, " "))
        .filter((q) => q.length > 0 && q.length <= 200),
    ),
  ];
  const limit = PLANS[await getPlan(user.id)].trackedKeywords;
  if (queries.length > limit) {
    return { status: "error", message: `Your plan tracks up to ${limit} keywords. Untick ${queries.length - limit} and try again.` };
  }

  const { error: brandError } = await supabase.from("websites").update({ brand_terms: brandTerms }).eq("id", websiteId);
  if (brandError) return { status: "error", message: "We couldn't save your brand terms. Please try again." };

  if (queries.length) {
    const { error } = await createAdminClient()
      .from("keywords")
      .upsert(
        queries.map((query) => ({ website_id: websiteId, query, is_tracked: true, is_branded: isBranded(query, brandTerms) })),
        { onConflict: "website_id,query" },
      );
    if (error) return { status: "error", message: "We couldn't save your keywords. Please try again." };

    // History windows imported before these picks kept only each day's top queries. Import them again so every
    // tracked keyword gets its full history (re-running a window is idempotent).
    await createAdminClient()
      .from("sync_jobs")
      .update({ status: "queued", attempts: 0, run_after: new Date().toISOString(), last_error: null })
      .eq("website_id", websiteId)
      .eq("kind", "backfill")
      .eq("status", "done");
  }
  redirect(`/sites/${websiteId}/overview`);
}
