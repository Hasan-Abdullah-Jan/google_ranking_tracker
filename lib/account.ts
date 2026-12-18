import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isPlanId, type PlanId } from "@/lib/plans";

export type Subscription = { plan: PlanId; status: string; currentPeriodEnd: string | null };

/** The signed-in user's subscription row (created with their account). RLS returns only their own. */
export async function getSubscription(): Promise<Subscription> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("subscriptions").select("plan, status, current_period_end").maybeSingle();
  if (error) throw new Error(`Could not load subscription: ${error.message}`);
  return {
    plan: data && isPlanId(data.plan) ? data.plan : "free",
    status: data?.status ?? "active",
    currentPeriodEnd: data?.current_period_end ?? null,
  };
}
