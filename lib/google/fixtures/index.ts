import { getKeywords } from "@/lib/demo/data";
import type { GscSite } from "@/lib/google/sites";

/**
 * Sample Search Console account for fixture mode (GSC_FIXTURES=1). Same fictional shop as the demo, on reserved
 * `.example` domains, plus the cases onboarding must handle: a URL-prefix duplicate, a second site, and an
 * unverified property that must stay hidden.
 */
export const FIXTURE_SITES: GscSite[] = [
  { siteUrl: "https://www.leafandkettle.example/", permissionLevel: "siteOwner" },
  { siteUrl: "sc-domain:leafandkettle.example", permissionLevel: "siteOwner" },
  { siteUrl: "https://blog.copperandsteam.example/", permissionLevel: "siteFullUser" },
  { siteUrl: "https://unverified.example/", permissionLevel: "siteUnverifiedUser" },
];

export type QueryRow = { keys: string[]; clicks: number; impressions: number; ctr: number; position: number };

/** Top queries for a window, shaped like a Search Analytics response with dimensions ['query']. */
export function fixtureQueryRows(): QueryRow[] {
  return getKeywords()
    .map((k) => ({ keys: [k.query], clicks: k.clicks, impressions: k.impressions, ctr: k.ctr, position: k.position }))
    .sort((a, b) => b.clicks - a.clicks);
}
