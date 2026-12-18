import {
  CreditCard, FileText, LayoutDashboard, Lightbulb, Search, Settings, ShieldCheck, Sparkles, Users, type LucideIcon,
} from "lucide-react";

export type NavItem = { label: string; icon: LucideIcon; soon?: boolean } & (
  | { scope: "site"; segment: string } // /sites/[siteId]/<segment>
  | { scope: "account"; href: string }
);

/** Sidebar order from blueprint §10. */
export const SITE_NAV: NavItem[] = [
  { scope: "site", segment: "overview", label: "Overview", icon: LayoutDashboard },
  { scope: "site", segment: "keywords", label: "Keywords", icon: Search },
  { scope: "site", segment: "opportunities", label: "Opportunities", icon: Lightbulb },
  { scope: "site", segment: "audit", label: "Website Audit", icon: ShieldCheck },
  { scope: "site", segment: "reports", label: "Reports", icon: FileText },
  { scope: "site", segment: "competitors", label: "Competitors", icon: Users, soon: true },
  { scope: "site", segment: "ai-visibility", label: "AI Visibility", icon: Sparkles, soon: true },
];

export const ACCOUNT_NAV: NavItem[] = [
  { scope: "account", href: "/settings", label: "Settings", icon: Settings },
  { scope: "account", href: "/billing", label: "Billing", icon: CreditCard },
];

/** Site sections a `/app?to=` link may open. */
export function isSiteSegment(segment: string | null | undefined): segment is string {
  return SITE_NAV.some((item) => item.scope === "site" && item.segment === segment);
}

export function siteIdFromPath(pathname: string): string | null {
  return /^\/sites\/([^/]+)/.exec(pathname)?.[1] ?? null;
}

/**
 * With a site in the URL, site links stay on that site. Without one (e.g. on /settings), they go through
 * /app, which picks the viewer's first site or sends them to onboarding.
 */
export function hrefFor(item: NavItem, siteId: string | null, query = ""): string {
  if (item.scope === "account") return item.href;
  if (!siteId) return `/app?to=${item.segment}`;
  return `/sites/${encodeURIComponent(siteId)}/${item.segment}${query ? `?${query}` : ""}`;
}

export function isActive(item: NavItem, pathname: string): boolean {
  if (item.scope === "account") return pathname === item.href || pathname.startsWith(`${item.href}/`);
  return new RegExp(`^/sites/[^/]+/${item.segment}(/|$)`).test(pathname);
}
