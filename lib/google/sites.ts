/** Pure helpers for Search Console properties. No network, so they're unit-tested directly. */

export type GscSite = {
  siteUrl: string;
  permissionLevel: "siteOwner" | "siteFullUser" | "siteRestrictedUser" | "siteUnverifiedUser" | string;
};

/** Properties the user can actually read data from, domain properties first, then alphabetically. */
export function usableSites(sites: GscSite[]): GscSite[] {
  return sites
    .filter((s) => s.permissionLevel !== "siteUnverifiedUser")
    .sort((a, b) => {
      const domainFirst = Number(isDomainProperty(b.siteUrl)) - Number(isDomainProperty(a.siteUrl));
      return domainFirst || hostOf(a.siteUrl).localeCompare(hostOf(b.siteUrl)) || a.siteUrl.localeCompare(b.siteUrl);
    });
}

/** Pre-selects the `sc-domain:` property when there is one: it covers every protocol and subdomain. */
export function preferredSite(sites: GscSite[]): GscSite | null {
  const usable = usableSites(sites);
  return usable.find((s) => isDomainProperty(s.siteUrl)) ?? usable[0] ?? null;
}

export function isDomainProperty(siteUrl: string): boolean {
  return siteUrl.startsWith("sc-domain:");
}

/** `sc-domain:example.com` → `example.com`; `https://www.example.com/shop/` → `www.example.com`. */
export function hostOf(siteUrl: string): string {
  if (isDomainProperty(siteUrl)) return siteUrl.slice("sc-domain:".length).toLowerCase();
  try {
    return new URL(siteUrl).hostname.toLowerCase();
  } catch {
    return siteUrl.toLowerCase();
  }
}

/** A friendly default name: the host without `www.`. */
export function defaultSiteName(siteUrl: string): string {
  return hostOf(siteUrl).replace(/^www\./, "");
}

/** How a property is shown in pickers. */
export function describeProperty(siteUrl: string): { label: string; hint: string } {
  if (isDomainProperty(siteUrl)) return { label: hostOf(siteUrl), hint: "Domain property: every subdomain and protocol" };
  return { label: siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""), hint: `URL-prefix property: only ${siteUrl}` };
}
