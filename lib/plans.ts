/**
 * Plan limits: the ONLY source of truth (blueprint §11). Enforce on the server in actions and jobs;
 * never trust limits sent from the browser. Keep in sync with the `plan_tier` enum in the database.
 */
export const PLANS = {
  free:    { price: 0,  sites: 1,  trackedKeywords: 10,  historyDays: 90,  queriesPerDay: 300,  auditPages: 25,   auditEvery: "monthly", opportunities: 3,  reports: "none",       aiPerMonth: 0 },
  starter: { price: 9,  sites: 1,  trackedKeywords: 50,  historyDays: 365, queriesPerDay: 1000, auditPages: 200,  auditEvery: "weekly",  opportunities: 20, reports: "email",      aiPerMonth: 0 },
  pro:     { price: 19, sites: 5,  trackedKeywords: 200, historyDays: 480, queriesPerDay: 1000, auditPages: 500,  auditEvery: "weekly",  opportunities: 20, reports: "pdf",        aiPerMonth: 200 },
  agency:  { price: 49, sites: 15, trackedKeywords: 500, historyDays: 480, queriesPerDay: 1000, auditPages: 1000, auditEvery: "weekly",  opportunities: 20, reports: "whitelabel", aiPerMonth: 600 },
} as const;

export type PlanId = keyof typeof PLANS;
export type PlanLimits = (typeof PLANS)[PlanId];
export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && Object.hasOwn(PLANS, value);
}

/** Marketing copy that sits beside the limits. Limits themselves are never restated here. */
export const PLAN_COPY: Record<PlanId, { name: string; tagline: string; highlight?: boolean }> = {
  free: { name: "Free", tagline: "See how Google sees your site." },
  starter: { name: "Starter", tagline: "For one site you want to grow." },
  pro: { name: "Pro", tagline: "For freelancers and growing businesses.", highlight: true },
  agency: { name: "Agency", tagline: "For agencies reporting to clients." },
};

const n = new Intl.NumberFormat("en-US");

function history(days: number): string {
  if (days >= 480) return "16 months of history";
  if (days >= 365) return "12 months of history";
  return `${days} days of history`;
}

/** Human-readable feature bullets derived from the limits, so pricing can never drift from enforcement. */
export function planFeatures(id: PlanId): string[] {
  const p = PLANS[id];
  const features = [
    p.sites === 1 ? "1 website" : `${n.format(p.sites)} websites`,
    `${n.format(p.trackedKeywords)} tracked keywords`,
    history(p.historyDays),
    `Site audit: ${n.format(p.auditPages)} pages, ${p.auditEvery}`,
    p.opportunities >= 20 ? "Full opportunity list" : `Top ${p.opportunities} opportunities`,
  ];
  if (p.reports === "email") features.push("Weekly email reports");
  if (p.reports === "pdf") features.push("Weekly email + PDF reports");
  if (p.reports === "whitelabel") features.push("White-label PDF reports");
  if (p.aiPerMonth > 0) features.push(`AI explanations (${n.format(p.aiPerMonth)}/month)`);
  return features;
}
